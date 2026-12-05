import { Response, NextFunction } from 'express'
import { createHash, randomInt, timingSafeEqual } from 'crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'
import { asaasCall, loadAsaasConn } from '../services/asaasService'
import { dispatchRevah } from '../services/revahProviderService'

// Cofre do Asaas: ver o saldo e resgatar para a conta bancária do gestor.
// Camadas: (1) só o usuário que criou o cofre, (2) senha própria (diferente do login), (3) código por e-mail a cada
// resgate, (4) só contas de destino cadastradas antes (e que esperam 24h para valer), (5) aviso por e-mail e registro de tudo.
const secret = () => `${process.env.JWT_SECRET || ''}:cofre`
const hash = (v: string) => createHash('sha256').update(`${v}:${process.env.JWT_SECRET || ''}`).digest('hex')
const HOLD_HOURS = 24
const MAX_FAILS = 5
const LOCK_MIN = 15
const CODE_MIN = 10
const brl = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const onlyDigits = (v: unknown) => String(v ?? '').replace(/\D/g, '')

const c = (req: AuthRequest) => ({ clinicId: req.user!.clinicId, tenantId: req.user!.tenantId, userId: req.user!.id })
const bad = (res: Response, status: number, error: string) => res.status(status).json({ error })

async function myEmail(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, firstName: true } })
  return { email: u?.email || '', name: u?.firstName || '' }
}

async function sendMail(to: string, subject: string, text: string) {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim()
  if (!to || !apiKey) throw new Error('Não foi possível enviar o e-mail de segurança. Tente novamente em instantes.')
  const r = await dispatchRevah('EMAIL', to, text, { apiKey, subject }, 'CompletoDonto <contato@dentalpos.com.br>')
  if (r.simulated) throw new Error('E-mail de segurança indisponível no momento.')
}
const notify = (to: string, subject: string, text: string) => sendMail(to, subject, text).catch((e) => console.error('Aviso do cofre:', e))

async function audit(req: AuthRequest, action: string, summary: string, entityId?: string) {
  await writeAudit({ clinicId: req.user!.clinicId, tenantId: req.user!.tenantId, actorId: req.user!.id, module: 'finance', action, entityType: 'Vault', entityId, summary, ipAddress: req.ip } as never).catch(() => {})
}

async function credentialOf(clinicId: string) {
  return prisma.vaultCredential.findUnique({ where: { clinicId } })
}

// Exige: usuário logado = dono do cofre + token do cofre aberto (senha digitada nos últimos 10 minutos).
export async function requireVault(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const cred = await credentialOf(req.user!.clinicId)
    if (!cred || cred.userId !== req.user!.id) return bad(res, 403, 'Acesso restrito ao gestor do cofre.')
    const token = String(req.header('x-vault-token') || '')
    try {
      const claims = jwt.verify(token, secret()) as { k?: string; u?: string; c?: string }
      if (claims.k !== 'vault' || claims.u !== req.user!.id || claims.c !== req.user!.clinicId) throw new Error('x')
    } catch { return bad(res, 401, 'Cofre fechado. Digite a senha do cofre.') }
    return next()
  } catch (e) {
    console.error('Cofre (acesso):', e)
    return bad(res, 500, 'Erro ao validar o acesso ao cofre.')
  }
}

async function newChallenge(req: AuthRequest, purpose: string, payload: unknown, mailSubject: string, mailBody: (code: string) => string) {
  const { clinicId, userId } = c(req)
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const { email } = await myEmail(userId)
  if (!email) throw new Error('Seu usuário não tem e-mail cadastrado.')
  await prisma.vaultChallenge.updateMany({ where: { clinicId, userId, purpose, usedAt: null }, data: { usedAt: new Date() } })
  const row = await prisma.vaultChallenge.create({ data: { clinicId, userId, purpose, codeHash: 'pending', payload: payload as never, expiresAt: new Date(Date.now() + CODE_MIN * 60000) } })
  await prisma.vaultChallenge.update({ where: { id: row.id }, data: { codeHash: hash(`${row.id}:${code}`) } })
  await sendMail(email, mailSubject, mailBody(code))
  return { challengeId: row.id, sentTo: email.replace(/^(.).*(@.*)$/, '$1***$2') }
}

// Confere o código e "gasta" o desafio de forma atômica (um código só vale uma vez).
async function consumeChallenge(req: AuthRequest, purpose: string, challengeId: string, code: string) {
  const { clinicId, userId } = c(req)
  const row = await prisma.vaultChallenge.findFirst({ where: { id: challengeId, clinicId, userId, purpose, usedAt: null } })
  if (!row || row.expiresAt.getTime() < Date.now()) throw Object.assign(new Error('Código expirado. Peça um novo.'), { status: 400 })
  if (row.attempts >= 5) throw Object.assign(new Error('Muitas tentativas. Peça um novo código.'), { status: 429 })
  const expected = Buffer.from(row.codeHash)
  const given = Buffer.from(hash(`${row.id}:${String(code).trim()}`))
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    await prisma.vaultChallenge.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } })
    throw Object.assign(new Error('Código incorreto.'), { status: 400 })
  }
  const used = await prisma.vaultChallenge.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } })
  if (used.count !== 1) throw Object.assign(new Error('Código já utilizado. Peça um novo.'), { status: 400 })
  return row
}
const fail = (res: Response, e: unknown, fallback: string) => {
  const st = (e as { status?: number }).status
  if (st) return bad(res, st, (e as Error).message)
  console.error(fallback, e)
  return bad(res, 400, e instanceof Error ? e.message : fallback)
}

export async function status(req: AuthRequest, res: Response) {
  try {
    const cred = await credentialOf(req.user!.clinicId)
    const isAdmin = req.user!.role === 'ADMIN'
    const asaas = Boolean(await loadAsaasConn(req.user!.clinicId))
    return res.json({ configured: Boolean(cred), mine: Boolean(cred && cred.userId === req.user!.id), canSetup: !cred && isAdmin, asaas })
  } catch (e) { return fail(res, e, 'Erro ao consultar o cofre.') }
}

export async function setupRequest(req: AuthRequest, res: Response) {
  try {
    if (req.user!.role !== 'ADMIN') return bad(res, 403, 'Só o administrador pode criar o cofre.')
    if (await credentialOf(req.user!.clinicId)) return bad(res, 409, 'O cofre já foi criado.')
    const password = String(req.body?.password || '')
    if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return bad(res, 400, 'A senha do cofre precisa ter pelo menos 10 caracteres, com letras e números.')
    const passwordHash = await bcrypt.hash(password, 12)
    const out = await newChallenge(req, 'SETUP', { passwordHash }, 'Código para criar o cofre', (code) => `Seu código para criar o cofre do CompletoDonto: ${code}\n\nEle vale por ${CODE_MIN} minutos. Se não foi você, ignore este e-mail.`)
    return res.json(out)
  } catch (e) { return fail(res, e, 'Erro ao iniciar a criação do cofre.') }
}

export async function setupConfirm(req: AuthRequest, res: Response) {
  try {
    if (req.user!.role !== 'ADMIN') return bad(res, 403, 'Só o administrador pode criar o cofre.')
    if (await credentialOf(req.user!.clinicId)) return bad(res, 409, 'O cofre já foi criado.')
    const ch = await consumeChallenge(req, 'SETUP', String(req.body?.challengeId || ''), String(req.body?.code || ''))
    const payload = ch.payload as { passwordHash?: string } | null
    if (!payload?.passwordHash) return bad(res, 400, 'Pedido inválido.')
    await prisma.vaultCredential.create({ data: { clinicId: req.user!.clinicId, userId: req.user!.id, passwordHash: payload.passwordHash } })
    await audit(req, 'VAULT_CREATED', 'Cofre do Asaas criado.')
    const { email } = await myEmail(req.user!.id)
    void notify(email, 'Cofre criado', 'O cofre do Asaas foi criado no CompletoDonto. Se não foi você, entre em contato imediatamente.')
    return res.status(201).json({ ok: true })
  } catch (e) { return fail(res, e, 'Erro ao criar o cofre.') }
}

export async function unlock(req: AuthRequest, res: Response) {
  try {
    const cred = await credentialOf(req.user!.clinicId)
    if (!cred || cred.userId !== req.user!.id) return bad(res, 403, 'Acesso restrito ao gestor do cofre.')
    if (cred.lockedUntil && cred.lockedUntil.getTime() > Date.now()) return bad(res, 429, `Cofre bloqueado por tentativas erradas. Tente de novo em ${Math.ceil((cred.lockedUntil.getTime() - Date.now()) / 60000)} minuto(s).`)
    const ok = await bcrypt.compare(String(req.body?.password || ''), cred.passwordHash)
    if (!ok) {
      const fails = cred.failedAttempts + 1
      await prisma.vaultCredential.update({ where: { id: cred.id }, data: fails >= MAX_FAILS ? { failedAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MIN * 60000) } : { failedAttempts: fails } })
      await audit(req, 'VAULT_UNLOCK_FAIL', `Senha do cofre incorreta (${fails}/${MAX_FAILS}).`)
      if (fails >= MAX_FAILS) { const { email } = await myEmail(req.user!.id); void notify(email, 'Cofre bloqueado', `O cofre foi bloqueado por ${LOCK_MIN} minutos após ${MAX_FAILS} senhas incorretas.`) }
      return bad(res, 401, 'Senha do cofre incorreta.')
    }
    await prisma.vaultCredential.update({ where: { id: cred.id }, data: { failedAttempts: 0, lockedUntil: null } })
    const token = jwt.sign({ k: 'vault', u: req.user!.id, c: req.user!.clinicId }, secret(), { expiresIn: '10m' })
    await audit(req, 'VAULT_UNLOCK', 'Cofre aberto.')
    const { email } = await myEmail(req.user!.id)
    void notify(email, 'Cofre aberto', `O cofre do Asaas foi aberto em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}. Se não foi você, troque a senha do sistema agora.`)
    return res.json({ token, expiresInMinutes: 10 })
  } catch (e) { return fail(res, e, 'Erro ao abrir o cofre.') }
}

export async function balance(req: AuthRequest, res: Response) {
  try {
    const conn = await loadAsaasConn(req.user!.clinicId)
    if (!conn) return bad(res, 400, 'A conta Asaas da clínica não está configurada.')
    const d = await asaasCall(conn, '/finance/balance')
    return res.json({ balance: Number(d?.balance ?? 0) })
  } catch (e) { return fail(res, e, 'Erro ao consultar o saldo no Asaas.') }
}

export async function listDestinations(req: AuthRequest, res: Response) {
  const rows = await prisma.vaultDestination.findMany({ where: { clinicId: req.user!.clinicId, revokedAt: null }, orderBy: { createdAt: 'desc' }, take: 20 })
  return res.json(rows.map((r) => ({ id: r.id, label: r.label, ownerName: r.ownerName, cpfCnpj: r.cpfCnpj.replace(/^(\d{3}).*(\d{2})$/, '$1.***.***-$2'), bankCode: r.bankCode, agency: r.agency, account: `${r.account}-${r.accountDigit}`, accountType: r.accountType, activeFrom: r.activeFrom, active: r.activeFrom.getTime() <= Date.now() })))
}

export async function destinationRequest(req: AuthRequest, res: Response) {
  try {
    const b = req.body || {}
    const d = { label: String(b.label || '').trim().slice(0, 60) || 'Minha conta', ownerName: String(b.ownerName || '').trim().slice(0, 120), cpfCnpj: onlyDigits(b.cpfCnpj), bankCode: onlyDigits(b.bankCode).slice(0, 4), agency: onlyDigits(b.agency).slice(0, 6), account: onlyDigits(b.account).slice(0, 14), accountDigit: String(b.accountDigit || '').replace(/[^0-9xX]/g, '').slice(0, 2), accountType: b.accountType === 'CONTA_POUPANCA' ? 'CONTA_POUPANCA' : 'CONTA_CORRENTE' }
    if (d.ownerName.length < 5 || ![11, 14].includes(d.cpfCnpj.length) || d.bankCode.length < 3 || !d.agency || !d.account || !d.accountDigit) return bad(res, 400, 'Preencha titular, CPF/CNPJ, banco, agência, conta e dígito.')
    const out = await newChallenge(req, 'DESTINATION', d, 'Código para cadastrar conta de resgate', (code) => `Código para cadastrar a conta de resgate (banco ${d.bankCode}, agência ${d.agency}, conta ${d.account}-${d.accountDigit}, titular ${d.ownerName}): ${code}\n\nVale por ${CODE_MIN} minutos. A conta só poderá receber resgates ${HOLD_HOURS} horas depois do cadastro. Se não foi você, ignore este e-mail.`)
    return res.json(out)
  } catch (e) { return fail(res, e, 'Erro ao cadastrar a conta.') }
}

export async function destinationConfirm(req: AuthRequest, res: Response) {
  try {
    const ch = await consumeChallenge(req, 'DESTINATION', String(req.body?.challengeId || ''), String(req.body?.code || ''))
    const d = ch.payload as Record<string, string>
    const row = await prisma.vaultDestination.create({ data: { clinicId: req.user!.clinicId, label: d.label, ownerName: d.ownerName, cpfCnpj: d.cpfCnpj, bankCode: d.bankCode, agency: d.agency, account: d.account, accountDigit: d.accountDigit, accountType: d.accountType, activeFrom: new Date(Date.now() + HOLD_HOURS * 3600000), createdById: req.user!.id } })
    await audit(req, 'VAULT_DESTINATION_ADD', `Conta de resgate cadastrada (banco ${d.bankCode}, ag. ${d.agency}).`, row.id)
    const { email } = await myEmail(req.user!.id)
    void notify(email, 'Conta de resgate cadastrada', `Uma conta de resgate foi cadastrada no cofre (banco ${d.bankCode}, agência ${d.agency}, titular ${d.ownerName}). Ela poderá receber resgates em ${HOLD_HOURS} horas. Se não foi você, entre em contato imediatamente.`)
    return res.status(201).json({ id: row.id, activeFrom: row.activeFrom })
  } catch (e) { return fail(res, e, 'Erro ao confirmar a conta.') }
}

export async function destinationRemove(req: AuthRequest, res: Response) {
  const r = await prisma.vaultDestination.updateMany({ where: { id: String(req.params.id), clinicId: req.user!.clinicId, revokedAt: null }, data: { revokedAt: new Date() } })
  if (r.count) await audit(req, 'VAULT_DESTINATION_REMOVE', 'Conta de resgate removida.', String(req.params.id))
  return res.json({ ok: true })
}

export async function transferRequest(req: AuthRequest, res: Response) {
  try {
    const amount = Math.round(Number(String(req.body?.amount ?? '').replace(',', '.')) * 100) / 100
    if (!Number.isFinite(amount) || amount < 1) return bad(res, 400, 'Informe o valor do resgate (mínimo R$ 1,00).')
    const dest = await prisma.vaultDestination.findFirst({ where: { id: String(req.body?.destinationId || ''), clinicId: req.user!.clinicId, revokedAt: null } })
    if (!dest) return bad(res, 400, 'Escolha uma conta de destino cadastrada.')
    if (dest.activeFrom.getTime() > Date.now()) return bad(res, 400, `Esta conta ainda está no período de segurança e poderá receber resgates a partir de ${dest.activeFrom.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.`)
    const conn = await loadAsaasConn(req.user!.clinicId)
    if (!conn) return bad(res, 400, 'A conta Asaas da clínica não está configurada.')
    const bal = Number((await asaasCall(conn, '/finance/balance'))?.balance ?? 0)
    if (amount > bal) return bad(res, 400, `Saldo insuficiente (disponível ${brl(bal)}).`)
    const type = req.body?.operationType === 'TED' ? 'TED' : 'PIX'
    const out = await newChallenge(req, 'TRANSFER', { destinationId: dest.id, amount, type }, `Código para resgatar ${brl(amount)}`, (code) => `Código para confirmar o resgate de ${brl(amount)} (${type}) para ${dest.ownerName} (banco ${dest.bankCode}, agência ${dest.agency}, conta ${dest.account}-${dest.accountDigit}): ${code}\n\nVale por ${CODE_MIN} minutos. Se não foi você, NÃO informe o código e troque as senhas.`)
    return res.json({ ...out, amount, type })
  } catch (e) { return fail(res, e, 'Erro ao iniciar o resgate.') }
}

export async function transferConfirm(req: AuthRequest, res: Response) {
  let transferId = ''
  try {
    const ch = await consumeChallenge(req, 'TRANSFER', String(req.body?.challengeId || ''), String(req.body?.code || ''))
    const p = ch.payload as { destinationId: string; amount: number; type: string }
    const dest = await prisma.vaultDestination.findFirst({ where: { id: p.destinationId, clinicId: req.user!.clinicId, revokedAt: null } })
    if (!dest || dest.activeFrom.getTime() > Date.now()) return bad(res, 400, 'Conta de destino indisponível.')
    const conn = await loadAsaasConn(req.user!.clinicId)
    if (!conn) return bad(res, 400, 'A conta Asaas da clínica não está configurada.')
    const row = await prisma.vaultTransfer.create({ data: { clinicId: req.user!.clinicId, userId: req.user!.id, destinationId: dest.id, amount: p.amount, status: 'PENDENTE' } })
    transferId = row.id
    try {
      const t = await asaasCall(conn, '/transfers', { method: 'POST', body: JSON.stringify({ value: p.amount, operationType: p.type === 'TED' ? 'TED' : 'PIX', bankAccount: { bank: { code: dest.bankCode }, accountName: dest.label, ownerName: dest.ownerName, cpfCnpj: dest.cpfCnpj, agency: dest.agency, account: dest.account, accountDigit: dest.accountDigit, bankAccountType: dest.accountType } }) })
      await prisma.vaultTransfer.update({ where: { id: row.id }, data: { status: String(t?.status || 'SOLICITADO'), asaasTransferId: t?.id || null } })
      await audit(req, 'VAULT_TRANSFER', `Resgate de ${brl(p.amount)} solicitado ao Asaas (${p.type}).`, row.id)
      const { email } = await myEmail(req.user!.id)
      void notify(email, `Resgate de ${brl(p.amount)} solicitado`, `Foi solicitado um resgate de ${brl(p.amount)} do Asaas para ${dest.ownerName} (banco ${dest.bankCode}, agência ${dest.agency}, conta ${dest.account}-${dest.accountDigit}). Se não foi você, entre em contato com o Asaas e com a WMundi imediatamente.`)
      return res.json({ ok: true, status: t?.status || 'SOLICITADO' })
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Falha no Asaas.'
      await prisma.vaultTransfer.update({ where: { id: row.id }, data: { status: 'FALHOU', error: msg.slice(0, 300) } })
      await audit(req, 'VAULT_TRANSFER_FAIL', `Resgate de ${brl(p.amount)} recusado: ${msg.slice(0, 120)}`, row.id)
      return bad(res, 400, `O Asaas não aceitou o resgate: ${msg}`)
    }
  } catch (e) { return fail(res, e, transferId ? 'Erro ao concluir o resgate.' : 'Erro ao confirmar o resgate.') }
}

export async function listTransfers(req: AuthRequest, res: Response) {
  const rows = await prisma.vaultTransfer.findMany({ where: { clinicId: req.user!.clinicId }, orderBy: { createdAt: 'desc' }, take: 30 })
  return res.json(rows.map((r) => ({ id: r.id, amount: Number(r.amount), status: r.status, error: r.error, createdAt: r.createdAt })))
}
