import type { Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { randomUUID } from 'crypto'
import { prisma } from '../lib/prisma'
import { SubscriptionError, startTrial } from '../services/subscriptionService'
import { finishLogin, jwtSecret } from './authController'
import { getDemoAccess } from '../services/demoAccessService'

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
  const token = jwt.sign({ k: 'cap', s: a + b, j: randomUUID() }, jwtSecret(), { expiresIn: '15m' })
  return res.json({ question: `${a} + ${b}`, token })
}

export function checkCaptcha(token: unknown, answer: unknown) {
  try {
    const p = jwt.verify(String(token || ''), jwtSecret()) as { k?: string; s?: number; j?: string; iat?: number }
    if (p.k !== 'cap' || !p.j || usedChallenges.has(p.j)) return false
    if (Date.now() / 1000 - Number(p.iat) < 3) return false // rápido demais para uma pessoa
    if (parseInt(String(answer), 10) !== p.s) return false
    usedChallenges.set(p.j, Date.now())
    for (const [k, t] of usedChallenges) if (Date.now() - t > 20 * 60_000) usedChallenges.delete(k)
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
