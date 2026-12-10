import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'
import { comparePassword } from '../services/userService'
import { resolveFinancialAlertFromOperation } from '../services/financialAlertResolutionService'
import { sendMail } from '../services/followUpService'
import { canSeePayables } from '../services/permissionService'
import { cashDestinationOf } from './financialController'

// Baixa com autorização: quem lança registra como foi pago (com comprovantes); só quem tem finance.approve autoriza,
// confirmando a própria senha. Tudo fica gravado: quem pediu, quem autorizou, quando e os comprovantes.

const METHODS: Record<string, string> = {
  DINHEIRO: 'Dinheiro', PIX: 'Pix', TRANSFERENCIA: 'Transferência / depósito no banco', BOLETO: 'Boleto',
  CARTAO_CREDITO: 'Cartão de crédito', CARTAO_DEBITO: 'Cartão de débito', CHEQUE: 'Cheque', OUTRO: 'Outro'
}
const MAX_PROOFS = 3
const MAX_PROOF_BYTES = 450_000
const PROOF_MIME = /^data:(image\/(png|jpe?g|webp)|application\/pdf);base64,/i

function ctx(req: AuthRequest) {
  if (!req.user) throw new Error('Não autenticado')
  return { clinicId: req.user.clinicId, tenantId: req.user.tenantId, actorId: req.user.id }
}
const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

async function actorName(clinicId: string, id: string, fallback: string) {
  const u = await prisma.user.findFirst({ where: { id, clinicId }, select: { firstName: true, lastName: true, email: true } })
  return u ? (`${u.firstName} ${u.lastName}`.trim() || u.email) : fallback
}

const notifyList = () =>
  String(process.env.SETTLEMENT_NOTIFY_EMAILS || 'robsonravel@wmundi.com').split(',').map(s => s.trim()).filter(Boolean)
const pendingLink = () => `${(String(process.env.PUBLIC_APP_URL || '').trim() || 'https://app.completodonto.com.br').replace(/\/$/, '')}/baixas-pendentes`
const brl = (v: unknown) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function cleanDetails(method: string, b: any) {
  const d = (b && typeof b === 'object') ? b : {}
  const out: Record<string, string> = {}
  const pick = (k: string, max = 80) => { const v = text(d[k], max); if (v) out[k] = v }
  if (method === 'CHEQUE') { pick('checkNumber', 30); pick('checkBank', 60); pick('checkHolder', 80); pick('checkDate', 12) }
  else if (method === 'CARTAO_CREDITO' || method === 'CARTAO_DEBITO') { pick('cardBrand', 30); pick('cardLast4', 4); pick('authCode', 30); pick('cardInstallments', 3) }
  else if (method === 'DINHEIRO') { pick('receiptNumber', 40); pick('receivedBy', 80) }
  else { pick('bankName', 60); pick('bankAccount', 60); pick('transactionId', 80) }
  return out
}

function validate(method: string, details: Record<string, string>, proofs: unknown[], note: string): string | null {
  if (!METHODS[method]) return 'Escolha como foi pago.'
  if (method === 'CHEQUE' && (!details.checkNumber || !details.checkBank)) return 'Cheque: informe o número e o banco.'
  if ((method === 'CARTAO_CREDITO' || method === 'CARTAO_DEBITO') && !details.cardBrand) return 'Cartão: informe a bandeira.'
  if (['PIX', 'TRANSFERENCIA', 'BOLETO'].includes(method) && !details.bankAccount) return 'Informe em qual banco/conta o valor entrou.'
  if (method === 'DINHEIRO' && !details.receiptNumber && !note) return 'Dinheiro: informe o número do recibo ou explique nas observações.'
  if (method !== 'DINHEIRO' && proofs.length === 0) return 'Anexe pelo menos um comprovante (foto ou PDF).'
  return null
}

function cleanProofs(raw: unknown): { ok: true; list: any[] } | { ok: false; error: string } {
  const arr = Array.isArray(raw) ? raw : []
  if (arr.length > MAX_PROOFS) return { ok: false, error: `No máximo ${MAX_PROOFS} comprovantes.` }
  const list: any[] = []
  for (const p of arr) {
    const data = typeof p?.data === 'string' ? p.data : ''
    if (!PROOF_MIME.test(data)) return { ok: false, error: 'Comprovante deve ser imagem (png, jpg, webp) ou PDF.' }
    if (Math.floor(data.length * 0.75) > MAX_PROOF_BYTES) return { ok: false, error: 'Cada comprovante deve ter até 450 KB (fotos são reduzidas automaticamente; PDF grande: tire foto da tela).' }
    list.push({ name: text(p?.name, 80) || 'comprovante', data })
  }
  return { ok: true, list }
}

export async function create(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, actorId } = ctx(req)
    const id = String(req.params.id)
    const entry = await prisma.financialEntry.findFirst({ where: { id, clinicId, tenantId } })
    if (!entry) return res.status(404).json({ error: 'Lançamento não encontrado.' })
    if (entry.type === 'EXPENSE' && !(await canSeePayables(req.user!))) return res.status(403).json({ error: 'Contas a pagar são só do setor Financeiro.' })
    if (entry.status === 'PAID' || entry.status === 'CANCELLED') return res.status(409).json({ error: 'Este lançamento já está baixado ou cancelado.' })
    const open = await prisma.settlementRequest.findFirst({ where: { clinicId, financialEntryId: id, status: 'PENDENTE' } })
    if (open) return res.status(409).json({ error: 'Já existe uma baixa aguardando autorização para esta parcela.' })
    const b = req.body || {}
    const method = text(b.method, 30).toUpperCase()
    const note = text(b.note, 500)
    const paidAt = b.paidAt ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(b.paidAt)) ? `${b.paidAt}T12:00:00-03:00` : String(b.paidAt)) : new Date()
    if (Number.isNaN(paidAt.getTime())) return res.status(400).json({ error: 'Data de pagamento inválida.' })
    if (paidAt.getTime() > Date.now() + 36 * 3600 * 1000) return res.status(400).json({ error: 'A data do pagamento não pode ser futura.' })
    const proofs = cleanProofs(b.proofs)
    if (!proofs.ok) return res.status(400).json({ error: proofs.error })
    const details = cleanDetails(method, b.details)
    const problem = validate(method, details, proofs.list, note)
    if (problem) return res.status(400).json({ error: problem })
    const requestedByName = await actorName(clinicId, actorId, req.user?.email || 'Usuário')
    const row = await prisma.settlementRequest.create({ data: {
      clinicId, tenantId, financialEntryId: id, method, paidAt, amount: entry.amount, details, proofs: proofs.list as any,
      note: note || null, requestedById: actorId, requestedByName
    } })
    await writeAudit({ clinicId, tenantId, actorId, module: 'finance', action: 'SETTLEMENT_REQUESTED', entityType: 'FinancialEntry', entityId: id,
      summary: `Baixa pedida (${METHODS[method]}) para ${entry.personName}: ${brl(entry.amount)}`, afterData: { requestId: row.id, method, details, proofCount: proofs.list.length } })
    const subject = `Baixa aguardando autorização: ${entry.personName} (${brl(entry.amount)})`
    const body = `${requestedByName} registrou o pagamento de ${entry.personName}, ${brl(entry.amount)} (${entry.description}), forma: ${METHODS[method]}.\n\nA baixa só vale depois da sua autorização:\n${pendingLink()}`
    for (const to of notifyList()) void sendMail(to, subject, body).catch(() => undefined)
    return res.status(201).json({ id: row.id, status: row.status })
  } catch (e) { console.error(e); return res.status(500).json({ error: 'Erro ao registrar a baixa.' }) }
}

export async function list(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = ctx(req)
    const status = text(req.query.status, 12).toUpperCase()
    const rows = await prisma.settlementRequest.findMany({
      where: { clinicId, tenantId, ...(['PENDENTE', 'APROVADA', 'RECUSADA'].includes(status) ? { status } : {}) },
      orderBy: { createdAt: 'desc' }, take: 300,
      select: { id: true, financialEntryId: true, status: true, method: true, paidAt: true, amount: true, details: true, note: true, requestedByName: true, decidedByName: true, decidedAt: true, decisionNote: true, createdAt: true }
    })
    const entries = await prisma.financialEntry.findMany({ where: { clinicId, id: { in: rows.map(r => r.financialEntryId) } }, select: { id: true, personName: true, description: true, dueDate: true, installment: true, installments: true, type: true } })
    const byId = new Map(entries.map(e => [e.id, e]))
    return res.json(rows.map(r => ({ ...r, amount: Number(r.amount), methodLabel: METHODS[r.method] || r.method, entry: byId.get(r.financialEntryId) || null })))
  } catch (e) { console.error(e); return res.status(500).json({ error: 'Erro ao listar baixas.' }) }
}

export async function get(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = ctx(req)
    const r = await prisma.settlementRequest.findFirst({ where: { id: String(req.params.id), clinicId, tenantId } })
    if (!r) return res.status(404).json({ error: 'Pedido de baixa não encontrado.' })
    return res.json({ ...r, amount: Number(r.amount), methodLabel: METHODS[r.method] || r.method })
  } catch (e) { console.error(e); return res.status(500).json({ error: 'Erro ao abrir a baixa.' }) }
}

async function checkPassword(req: AuthRequest, password: string) {
  const u = await prisma.user.findFirst({ where: { id: req.user!.id, clinicId: req.user!.clinicId }, select: { password: true } })
  return !!u && !!password && comparePassword(password, u.password)
}

export async function approve(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, actorId } = ctx(req)
    const id = String(req.params.id)
    const r = await prisma.settlementRequest.findFirst({ where: { id, clinicId, tenantId } })
    if (!r) return res.status(404).json({ error: 'Pedido de baixa não encontrado.' })
    if (r.status !== 'PENDENTE') return res.status(409).json({ error: 'Este pedido já foi decidido.' })
    if (!(await checkPassword(req, String(req.body?.password || '')))) {
      await writeAudit({ clinicId, tenantId, actorId, module: 'finance', action: 'SETTLEMENT_PASSWORD_FAILED', entityType: 'SettlementRequest', entityId: id, summary: 'Senha incorreta ao autorizar baixa' })
      return res.status(401).json({ error: 'Senha incorreta.' })
    }
    const entry = await prisma.financialEntry.findFirst({ where: { id: r.financialEntryId, clinicId, tenantId } })
    if (!entry) return res.status(404).json({ error: 'Lançamento não encontrado.' })
    if (entry.status === 'PAID' || entry.status === 'CANCELLED') return res.status(409).json({ error: 'O lançamento já está baixado ou cancelado.' })
    const decidedByName = await actorName(clinicId, actorId, req.user?.email || 'Usuário')
    const note = text(req.body?.note, 300)
    const details = (r.details || {}) as Record<string, string>
    const detailText = Object.entries(details).map(([k, v]) => `${k}: ${v}`).join('; ')
    const log = `[Baixa] ${METHODS[r.method] || r.method}${detailText ? ` (${detailText})` : ''}. Pedida por ${r.requestedByName} em ${r.createdAt.toLocaleDateString('pt-BR')}, autorizada por ${decidedByName}.${r.note ? ` Obs.: ${r.note}` : ''}`
    const method = METHODS[r.method] || r.method
    const [, row] = await prisma.$transaction([
      prisma.settlementRequest.update({ where: { id }, data: { status: 'APROVADA', decidedById: actorId, decidedByName, decidedAt: new Date(), decisionNote: note || null } }),
      prisma.financialEntry.update({ where: { id: entry.id }, data: {
        status: 'PAID', paidAt: r.paidAt, settledById: actorId, settledByName: decidedByName, paymentMethod: method.slice(0, 40),
        cashDestination: cashDestinationOf(null, method), destinationAccount: (details.bankAccount || details.bankName || '').slice(0, 80) || null,
        destinationAt: r.paidAt, paymentReceipt: `baixa:${id}`.slice(0, 120), notes: `${entry.notes ? entry.notes + '\n' : ''}${log}`.slice(0, 4000)
      } })
    ])
    await writeAudit({ clinicId, tenantId, actorId, module: 'finance', action: 'SETTLEMENT_APPROVED', entityType: 'FinancialEntry', entityId: entry.id,
      summary: `Baixa autorizada por ${decidedByName}: ${entry.personName} ${brl(entry.amount)}`, beforeData: entry, afterData: { requestId: id, requestedBy: r.requestedByName } })
    await resolveFinancialAlertFromOperation({ clinicId, tenantId, actorId, ipAddress: req.ip, userAgent: req.get('user-agent') }, { sourceEntityType: 'FinancialEntry', sourceEntityId: entry.id, action: 'SETTLEMENT' }).catch(() => undefined)
    return res.json({ ok: true, entry: row })
  } catch (e) { console.error(e); return res.status(500).json({ error: 'Erro ao autorizar a baixa.' }) }
}

export async function reject(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, actorId } = ctx(req)
    const id = String(req.params.id)
    const r = await prisma.settlementRequest.findFirst({ where: { id, clinicId, tenantId } })
    if (!r) return res.status(404).json({ error: 'Pedido de baixa não encontrado.' })
    if (r.status !== 'PENDENTE') return res.status(409).json({ error: 'Este pedido já foi decidido.' })
    const note = text(req.body?.note, 300)
    if (!note) return res.status(400).json({ error: 'Explique o motivo da recusa.' })
    if (!(await checkPassword(req, String(req.body?.password || '')))) return res.status(401).json({ error: 'Senha incorreta.' })
    const decidedByName = await actorName(clinicId, actorId, req.user?.email || 'Usuário')
    await prisma.settlementRequest.update({ where: { id }, data: { status: 'RECUSADA', decidedById: actorId, decidedByName, decidedAt: new Date(), decisionNote: note } })
    await writeAudit({ clinicId, tenantId, actorId, module: 'finance', action: 'SETTLEMENT_REJECTED', entityType: 'FinancialEntry', entityId: r.financialEntryId, summary: `Baixa recusada por ${decidedByName}: ${note}` })
    return res.json({ ok: true })
  } catch (e) { console.error(e); return res.status(500).json({ error: 'Erro ao recusar a baixa.' }) }
}
