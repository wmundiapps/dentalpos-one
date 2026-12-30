import type { Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { randomUUID, randomBytes } from 'crypto'
import type { AuthRequest } from '../middleware/auth'
import { hashPassword } from '../services/userService'
import { prisma } from '../lib/prisma'
import { SubscriptionError, startTrial } from '../services/subscriptionService'
import { finishLogin, jwtSecret } from './authController'
import { getDemoAccess } from '../services/demoAccessService'
import { confirmEmailToken } from '../services/signupGuardService'

// Cadastro rápido (22/12/2026): um formulário só, na landing ou em /cadastro. Cria a conta, libera o teste e já entra no sistema.
// Travas: conferência do CRO (formato + UF + um CRO por conta), anti-robô (conta assinada pelo servidor + campo escondido + tempo mínimo) e limite por IP.
const UFS = new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '))
const usedChallenges = new Map<string, number>()
const attempts = new Map<string, number[]>()
const MAX_PER_IP = 6
const WINDOW = 60 * 60_000

function ipOf(req: Request) { return req.ip || req.socket.remoteAddress || 'unknown' }
function recent(ip: string) { const n = Date.now(); const l = (attempts.get(ip) || []).filter((t) => n - t < WINDOW); attempts.set(ip, l); return l }
const text = (v: unknown, max = 160) => String(v ?? '').replace(/[<>]/g, '').trim().slice(0, max)
const digits = (v: unknown) => String(v ?? '').replace(/\D/g, '')

export function captcha(_req: Request, res: Response) {
  const a = 2 + Math.floor(Math.random() * 8), b = 2 + Math.floor(Math.random() * 8)
  const token = jwt.sign({ k: 'cap', s: a + b, j: randomUUID() }, jwtSecret(), { expiresIn: '2h' }) // bilhete: vale de 3 s a 2 h (antirrobô, item 13)
  return res.json({ question: `${a} + ${b}`, token })
}

export function checkCaptcha(token: unknown, answer: unknown) {
  try {
    const p = jwt.verify(String(token || ''), jwtSecret()) as { k?: string; s?: number; j?: string; iat?: number }
    if (p.k !== 'cap' || !p.j || usedChallenges.has(p.j)) return false
    if (Date.now() / 1000 - Number(p.iat) < 3) return false // rápido demais para uma pessoa
    if (parseInt(String(answer), 10) !== p.s) return false
    usedChallenges.set(p.j, Date.now())
    for (const [k, t] of usedChallenges) if (Date.now() - t > 130 * 60_000) usedChallenges.delete(k)
    return true
  } catch { return false }
}

export function normalizeCro(raw: unknown, ufRaw: unknown) {
  let uf = text(ufRaw, 2).toUpperCase()
  let s = text(raw, 30).toUpperCase()
  const m = /^(?:CRO[\s-]*)?([A-Z]{2})[\s-]*([\d.]+)$/.exec(s) // "PR-12345"
  if (m && UFS.has(m[1])) { uf = uf || m[1]; s = m[2] }
  const num = digits(s)
  return { uf, num: num.replace(/^0+/, '') }
}

export async function quickSignup(req: Request, res: Response) {
  try {
    const b = req.body || {}
    if (b.site) return res.status(201).json({ ok: true }) // campo escondido preenchido: robô
    const ip = ipOf(req)
    if (recent(ip).length >= MAX_PER_IP) return res.status(429).json({ error: 'Muitas tentativas. Tente de novo mais tarde.' })
    if (!checkCaptcha(b.captchaToken, b.captchaAnswer)) return res.status(400).json({ error: 'Resposta do anti-robô incorreta ou expirada. Tente de novo.', captcha: true })

    const full = text(b.nome, 120).split(/\s+/).filter(Boolean)
    if (full.length < 2) return res.status(400).json({ error: 'Informe seu nome completo (nome e sobrenome).' })
    const cro = normalizeCro(b.cro, b.uf)
    if (!UFS.has(cro.uf)) return res.status(400).json({ error: 'Informe a UF do seu CRO (ex.: PR).' })
    if (cro.num.length < 3 || cro.num.length > 7) return res.status(400).json({ error: 'Confira o número do CRO (somente os números, de 3 a 7 dígitos).' })
    const croText = `${cro.uf}-${cro.num}`
    // Um CRO por conta: quem já tem teste ou assinatura entra pela conta que já existe.
    const same = await prisma.doctor.findFirst({ where: { croState: cro.uf, cro: { in: [croText, cro.num, `CRO-${croText}`] }, isActive: true }, select: { id: true } })
    if (same) return res.status(409).json({ error: 'Este CRO já possui acesso ao CompletoDonto. Entre com a conta que você já criou (ou use "esqueci a senha").' })

    recent(ip).push(Date.now())
    const first = full[0]
    const last = full.slice(1).join(' ')
    const login = String(b.email || '').trim().toLowerCase()
    const result = await startTrial({
      quick: true, plan: b.plano || b.plan || 'BASIC', clinicName: text(b.clinica) || `Consultório de ${first}`, firstName: first, lastName: last,
      phone: b.zap || b.phone, email: login, password: b.password, cro: croText, croState: cro.uf, state: cro.uf, city: text(b.cidade) || 'Não informada',
      specialty: b.specialty, promoCode: b.promoCode, acceptTerms: b.acceptTerms === true,
    }, ip)
    const user = await prisma.user.findFirst({ where: { clinicId: result.clinicId, email: login }, select: { id: true } })
    const ticket = user ? jwt.sign({ k: 'signup', u: user.id }, jwtSecret(), { expiresIn: '5m' }) : null
    return res.status(201).json({ ...result, ticket })
  } catch (error) {
    if (error instanceof SubscriptionError) return res.status(error.status).json({ error: error.message })
    console.error('Cadastro rápido:', error instanceof Error ? error.message : 'erro')
    return res.status(500).json({ error: 'Não foi possível concluir o cadastro agora. Tente de novo em instantes.' })
  }
}

// Entra no sistema logo depois do cadastro, sem pedir login e senha de novo.
export async function ticketLogin(req: Request, res: Response) {
  try {
    const p = jwt.verify(String(req.body?.ticket || ''), jwtSecret()) as { k?: string; u?: string }
    if (p.k !== 'signup' || !p.u) return res.status(401).json({ error: 'Link de entrada expirado. Entre com seu login e senha.' })
    const user = await prisma.user.findUnique({ where: { id: p.u } })
    if (!user || !user.isActive) return res.status(401).json({ error: 'Link de entrada expirado. Entre com seu login e senha.' })
    const demo = await getDemoAccess(user.clinicId)
    return finishLogin(req, res, user, demo)
  } catch { return res.status(401).json({ error: 'Link de entrada expirado. Entre com seu login e senha.' }) }
}

// ---------- cadastro instantâneo (24/12/2026, decisão do Robson) ----------
// Só nome, WhatsApp e e-mail: a conta nasce na hora, com senha aleatória, e a pessoa já entra no sistema.
// Depois de aberto, um popup pede para criar login/senha (e CRO). O lead também fica em landing_lead para a equipe chamar no WhatsApp.
const SETUP_KEY = 'ACCOUNT_SETUP'
export async function instantSignup(req: Request, res: Response) {
  try {
    const b = req.body || {}
    if (b.site) return res.status(201).json({ ok: true })
    const ip = ipOf(req)
    if (recent(ip).length >= MAX_PER_IP) return res.status(429).json({ error: 'Muitas tentativas. Tente de novo mais tarde.' })
    if (!checkCaptcha(b.captchaToken, b.captchaAnswer)) return res.status(400).json({ error: 'Resposta do anti-robô incorreta ou expirada. Tente de novo.', captcha: true })
    const parts = text(b.nome, 120).split(/\s+/).filter(Boolean)
    if (parts.length < 1 || parts[0].length < 2) return res.status(400).json({ error: 'Informe seu nome.' })
    const zap = digits(b.zap)
    if (zap.length < 10 || zap.length > 13) return res.status(400).json({ error: 'Informe o WhatsApp com DDD.' })
    const email = String(b.email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Informe um e-mail válido.' })
    // CRO e cidade são obrigatórios para conferir que é dentista (a senha fica para depois, no popup dentro do sistema)
    const cro = normalizeCro(b.cro, b.uf)
    if (!UFS.has(cro.uf)) return res.status(400).json({ error: 'Informe a UF do seu CRO (ex.: PR).' })
    if (cro.num.length < 3 || cro.num.length > 7) return res.status(400).json({ error: 'Confira o número do CRO (somente os números, de 3 a 7 dígitos).' })
    const cidade = text(b.cidade, 80)
    if (cidade.length < 2) return res.status(400).json({ error: 'Informe sua cidade.' })
    const croText = `${cro.uf}-${cro.num}`
    const same = await prisma.doctor.findFirst({ where: { croState: cro.uf, cro: { in: [croText, cro.num, `CRO-${croText}`] }, isActive: true }, select: { id: true } })
    if (same) return res.status(409).json({ error: 'Este CRO já possui acesso ao CompletoDonto. Entre com a conta que você já criou (ou use "esqueci a senha").' })
    recent(ip).push(Date.now())
    // guarda o lead antes de tudo: mesmo que a criação da conta falhe, a equipe tem nome e WhatsApp
    await prisma.$executeRaw`insert into landing_lead (origem, perfil, nome, email, whatsapp, cidade, cro, utm_source, utm_campaign, status) values ('cadastro-instantaneo', 'Profissional', ${text(b.nome, 120)}, ${email}, ${zap}, ${cidade}, ${croText}, ${text(b.utm_source, 60)}, ${text(b.utm_campaign, 80)}, 'novo')`.catch((e) => console.error('landing_lead:', e instanceof Error ? e.message : e))
    const first = parts[0]
    const last = parts.slice(1).join(' ') || '-'
    const result = await startTrial({
      quick: true, instant: true, plan: 'BASIC', clinicName: `Consultório de ${first}`, firstName: first, lastName: last,
      phone: zap, email, password: randomBytes(18).toString('base64url'), cro: croText, croState: cro.uf, state: cro.uf, city: cidade, acceptTerms: true, promoCode: b.cupom,
    }, ip)
    const user = await prisma.user.findFirst({ where: { clinicId: result.clinicId, email }, select: { id: true, tenantId: true } })
    if (user) await prisma.tenantFeatureFlag.upsert({
      where: { clinicId_key: { clinicId: result.clinicId, key: SETUP_KEY } }, update: { enabled: true },
      create: { clinicId: result.clinicId, tenantId: user.tenantId, key: SETUP_KEY, enabled: true, rolloutStage: 'GA', metadata: { userId: user.id } as never },
    })
    const ticket = user ? jwt.sign({ k: 'signup', u: user.id }, jwtSecret(), { expiresIn: '10m' }) : null
    return res.status(201).json({ ...result, ticket })
  } catch (error) {
    if (error instanceof SubscriptionError) return res.status(error.status).json({ error: error.message })
    console.error('Cadastro instantâneo:', error instanceof Error ? error.message : 'erro')
    return res.status(500).json({ error: 'Não foi possível abrir o sistema agora. Tente de novo em instantes.' })
  }
}

export async function setupStatus(req: AuthRequest, res: Response) {
  const f = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId: req.user!.clinicId, key: SETUP_KEY } }, select: { enabled: true, metadata: true } }).catch(() => null)
  const meta = (f?.metadata || {}) as { userId?: string }
  return res.json({ pending: Boolean(f?.enabled && meta.userId === req.user!.id) })
}

// Popup de depois de aberto: cria a senha (e CRO/clínica) da conta. Só vale enquanto o cadastro instantâneo está pendente.
export async function completeSetup(req: AuthRequest, res: Response) {
  try {
    const f = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId: req.user!.clinicId, key: SETUP_KEY } } })
    const meta = (f?.metadata || {}) as { userId?: string }
    if (!f?.enabled || meta.userId !== req.user!.id) return res.status(409).json({ error: 'Seu acesso já está configurado.' })
    const b = req.body || {}
    const password = String(b.password || '')
    if (password.length < 10) return res.status(400).json({ error: 'A senha deve ter pelo menos 10 caracteres.' })
    await prisma.user.update({ where: { id: req.user!.id }, data: { password: await hashPassword(password) } })
    const clinicName = text(b.clinica, 120)
    if (clinicName) await prisma.clinic.update({ where: { id: req.user!.clinicId }, data: { name: clinicName } }).catch(() => undefined)
    const cro = normalizeCro(b.cro, b.uf)
    if (UFS.has(cro.uf) && cro.num.length >= 3 && cro.num.length <= 7) {
      await prisma.doctor.updateMany({ where: { clinicId: req.user!.clinicId }, data: { cro: `${cro.uf}-${cro.num}`, croState: cro.uf } }).catch(() => undefined)
    }
    await prisma.tenantFeatureFlag.update({ where: { id: f.id }, data: { enabled: false, metadata: { ...meta, doneAt: new Date().toISOString() } as never } })
    return res.json({ ok: true })
  } catch (error) {
    console.error('Configuração da conta:', error instanceof Error ? error.message : 'erro')
    return res.status(500).json({ error: 'Não foi possível salvar agora. Tente de novo.' })
  }
}

// Link do e-mail "Confirme seu e-mail" (antirrobô: nada vai ao Asaas antes da confirmação).
export async function confirmEmail(req: Request, res: Response) {
  const ok = await confirmEmailToken(String(req.query.t || ''))
  const msg = ok ? 'E-mail confirmado. Volte ao CompletoDonto e cadastre a forma de pagamento em Configurações &gt; Minha assinatura.' : 'Link inválido ou expirado. Tente cadastrar o pagamento de novo para receber um novo link.'
  res.status(ok ? 200 : 400).type('html').send(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CompletoDonto</title></head><body style="font-family:sans-serif;max-width:520px;margin:40px auto;padding:0 16px"><h2>CompletoDonto</h2><p>${msg}</p><p><a href="https://app.dentalpos.com.br/">Abrir o sistema</a></p></body></html>`)
}
