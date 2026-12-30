import { createHash, createHmac, timingSafeEqual } from 'crypto'
import { promises as dns } from 'dns'
import type { Request } from 'express'

import { prisma } from './prisma'

// Antirrobô dos cadastros públicos (demonstração, formulário da landing e cadastro de usuário).
// Origem: playbook do ClubeFaz, item 13 (dez/2026: 22 contas falsas do mesmo IP, e-mail descartável e se passando pela equipe).
// 1. E-mail descartável e domínios do próprio DentalPos são recusados.
// 2. O domínio do e-mail precisa receber e-mail (registro MX).
// 3. Campo-isca escondido (`website`): gente não vê e não preenche; robô preenche.
// 4. Bilhete do formulário: o cadastro só vale entre 3 s e 2 h depois de a tela abrir.
// 5. No máximo 3 contas por IP em 24 h, contadas na auditoria.

export class SignupGuardError extends Error {
  constructor(public status: number, message: string, public code = 'SIGNUP_BLOCKED') {
    super(message)
  }
}

const DISPOSABLE = new Set([
  // Guerrilla Mail e espelhos
  'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamail.biz', 'guerrillamail.de', 'guerrillamail.info',
  'guerrillamailblock.com', 'sharklasers.com', 'grr.la', 'pokemail.net', 'spam4.me',
  // Os mais usados
  'yopmail.com', 'yopmail.fr', 'yopmail.net', 'cool.fr.nf', 'jetable.fr.nf', 'nospam.ze.tc', 'nomail.xl.cx', 'mega.zik.dj', 'speed.1s.fr',
  'courriel.fr.nf', 'moncourrier.fr.nf', 'monemail.fr.nf', 'monmail.fr.nf',
  'mailinator.com', 'mailinator.net', 'mailinator2.com', 'notmailinator.com', 'reallymymail.com', 'mailinater.com',
  'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'tempmail.net', 'tempmailo.com', 'tempmail.dev', 'tempmailaddress.com', 'tempr.email',
  'tmpmail.org', 'tmpmail.net', 'tmails.net', 'tempinbox.com', 'tempail.com', 'tempemail.co', 'tempemail.net', 'temporary-mail.net',
  '10minutemail.com', '10minutemail.net', '10minutemail.co.uk', '10minutemail.de', '10minemail.com', '20minutemail.com', '30minutemail.com',
  'throwawaymail.com', 'trashmail.com', 'trashmail.net', 'trashmail.de', 'trashmail.io', 'trash-mail.com', 'trashmail.me', 'mytrashmail.com',
  'getnada.com', 'nada.email', 'getairmail.com', 'dispostable.com', 'discard.email', 'discardmail.com', 'discardmail.de',
  'maildrop.cc', 'mailnesia.com', 'mailcatch.com', 'mintemail.com', 'mohmal.com', 'emailondeck.com', 'fakeinbox.com', 'fakemail.net',
  'fake-mail.net', 'burnermail.io', 'spamgourmet.com', 'spambox.us', 'spamex.com', 'mailpoof.com', 'inboxkitten.com', 'emailfake.com',
  'email-fake.com', 'fakemailgenerator.com', 'armyspy.com', 'cuvox.de', 'dayrep.com', 'einrot.com', 'fleckens.hu', 'gustr.com', 'jourrapide.com',
  'rhyta.com', 'superrito.com', 'teleworm.us', 'mailtemp.net', 'emailtemporario.com.br', 'emailtemporal.org', 'correotemporal.org',
  'tempmail.plus', 'mail.tm', 'mail.gw', 'dropmail.me', '1secmail.com', '1secmail.net', '1secmail.org', 'esiix.com', 'wwjmp.com',
  'xojxe.com', 'yoggm.com', 'byom.de', 'mvrht.net', 'mailbox.in.ua', 'harakirimail.com', 'anonbox.net', 'mailforspam.com',
  'spamfree24.org', 'incognitomail.org', 'mailexpire.com', 'meltmail.com', 'mt2015.com', 'mailsac.com',
  'emailnax.com', 'linshiyouxiang.net', 'bccto.me', 'chacuo.net', 'moakt.com', 'moakt.cc', 'tmail.ws', 'tmpeml.com', 'mailto.plus',
  'fexpost.com', 'fexbox.org', 'rover.info', 'inpwa.com', 'kzccv.com', 'vintomaper.com', 'cyclelove.cc', 'zeroe.ml', 'luxusmail.org',
  'mailnull.com', 'spamherelots.com', 'objectmail.com', 'proxymail.eu', 'rcpt.at', 'trbvm.com', 'wegwerfmail.de', 'wegwerfmail.net',
  'emltmp.com', 'tmpbox.net', 'mailna.co', 'mailna.in', 'mailna.me', 'altmails.com', 'tempmailin.com', 'eyepaste.com',
])

// Ninguém se cadastra pela tela com e-mail do próprio sistema: contas da equipe nascem por script/SQL
const OWN_DOMAINS = [
  'dentalpos.com.br', 'dentalpos.com', 'completodonto.com.br', 'completodonto.com',
  'wmundi.com', 'wmundi.com.br', 'revah.com.br', 'spacehour.com.br',
]

function domainOf(email: string) {
  return email.slice(email.lastIndexOf('@') + 1).toLowerCase()
}

function matches(domain: string, list: Iterable<string>) {
  for (const d of list) if (domain === d || domain.endsWith(`.${d}`)) return true
  return false
}

export function isDisposableEmail(email: string) {
  return matches(domainOf(email), DISPOSABLE)
}

// Sem registro MX (nem A) o domínio não recebe e-mail. Falha de DNS que não seja "não existe" deixa passar.
async function receivesEmail(domain: string) {
  const timeout = new Promise<'timeout'>(resolve => setTimeout(() => resolve('timeout'), 3000))
  try {
    const mx = await Promise.race([dns.resolveMx(domain), timeout])
    if (mx === 'timeout') return true
    if (mx.length) return true
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code
    if (code !== 'ENOTFOUND' && code !== 'ENODATA') return true
  }
  try {
    const a = await Promise.race([dns.resolve4(domain), timeout])
    return a === 'timeout' || a.length > 0
  } catch {
    return false
  }
}

export async function assertAcceptableEmail(email: string) {
  const domain = domainOf(email)
  if (matches(domain, OWN_DOMAINS)) {
    throw new SignupGuardError(400, 'Este e-mail não pode ser usado no cadastro. Use o seu e-mail pessoal ou o da clínica.', 'EMAIL_NOT_ALLOWED')
  }
  if (matches(domain, DISPOSABLE)) {
    throw new SignupGuardError(400, 'E-mail temporário não é aceito. Use um e-mail que você acessa sempre: é por ele que chegam os avisos da sua clínica.', 'EMAIL_DISPOSABLE')
  }
  if (!(await receivesEmail(domain))) {
    throw new SignupGuardError(400, 'Este domínio de e-mail não existe ou não recebe mensagens. Confira se digitou certo.', 'EMAIL_DOMAIN_INVALID')
  }
}

// Campo-isca: "website" fica escondido na tela. Preenchido = robô.
export function assertHoneypot(body: any) {
  const value = body?.website
  if (typeof value === 'string' ? value.trim() !== '' : value != null && value !== false) {
    throw new SignupGuardError(400, 'Não foi possível concluir o cadastro. Recarregue a página e tente de novo.', 'HONEYPOT')
  }
}

// Bilhete do formulário: "<emitido em ms>.<assinatura>"
const MIN_MS = 3_000
const MAX_MS = 2 * 60 * 60_000

function formKey() {
  const secret = process.env.FORM_TOKEN_SECRET || process.env.JWT_SECRET || process.env.DOCUMENT_ENCRYPTION_KEY || 'dev'
  return createHash('sha256').update(`form-token:${secret}`).digest()
}
function sign(ts: string) {
  return createHmac('sha256', formKey()).update(ts).digest('base64url')
}

export function issueFormToken(now = Date.now()) {
  const ts = String(now)
  return `${ts}.${sign(ts)}`
}

export function assertFormToken(token: unknown, now = Date.now()) {
  const again = new SignupGuardError(400, 'A página ficou aberta tempo demais ou foi enviada rápido demais. Recarregue a página e tente de novo.', 'FORM_TOKEN')
  if (typeof token !== 'string' || !/^\d{13}\.[\w-]{43}$/.test(token)) throw again
  const [ts, sig] = token.split('.')
  const expected = Buffer.from(sign(ts))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw again
  const age = now - Number(ts)
  if (age < MIN_MS || age > MAX_MS) throw again
}

export function clientIp(req: Request) {
  return req.ip || req.socket?.remoteAddress || 'unknown'
}

// No máximo `limit` cadastros por IP em 24 h (a auditoria é a fonte: ação DEMO_REGISTER / USER_REGISTER).
export async function assertIpQuota(ip: string, actions: string[] = ['DEMO_REGISTER', 'USER_REGISTER'], limit = 3) {
  const since = new Date(Date.now() - 24 * 60 * 60_000)
  const count = await prisma.auditLog.count({ where: { action: { in: actions }, ipAddress: ip, createdAt: { gte: since } } })
  if (count >= limit) {
    throw new SignupGuardError(429, 'Muitos cadastros feitos a partir desta conexão hoje. Tente amanhã ou fale com o suporte pelo WhatsApp do site.', 'IP_QUOTA')
  }
}

// Conjunto completo, na ordem barata -> cara.
export async function guardSignup(req: Request, opts: { email: string; actions?: string[]; requireToken?: boolean }) {
  assertHoneypot(req.body)
  if (opts.requireToken !== false) assertFormToken(req.body?.formToken)
  await assertIpQuota(clientIp(req), opts.actions)
  await assertAcceptableEmail(opts.email)
}

// Formulário da landing (sem conta): não há auditoria para contar, então o limite fica na memória do servidor.
// Cada envio manda e-mail para o endereço informado, por isso o robô não pode usar o formulário para mandar spam.
const landingHits = new Map<string, number[]>()
const LANDING_LIMIT = 5
const LANDING_WINDOW_MS = 60 * 60_000

export async function guardLanding(req: Request, email: string) {
  assertHoneypot(req.body)
  const ip = clientIp(req)
  const now = Date.now()
  const recent = (landingHits.get(ip) ?? []).filter(t => now - t < LANDING_WINDOW_MS)
  if (recent.length >= LANDING_LIMIT) {
    throw new SignupGuardError(429, 'Muitos envios a partir desta conexão. Tente de novo mais tarde.', 'IP_QUOTA')
  }
  recent.push(now)
  landingHits.set(ip, recent)
  if (landingHits.size > 5000) for (const [k, v] of landingHits) if (!v.some(t => now - t < LANDING_WINDOW_MS)) landingHits.delete(k)
  await assertAcceptableEmail(email)
}
