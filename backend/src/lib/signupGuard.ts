import { createHash, createHmac, timingSafeEqual } from 'crypto'
import { promises as dns } from 'dns'

import { prisma } from './prisma'

// Antirrobô do cadastro (/cadastro, POST /billing/signup). Adaptado do ClubeFaz (docs/PLAYBOOK-reaproveitar.md, item 13).
// 1. E-mail descartável e domínios do próprio DentalPos/WMundi são recusados.
// 2. O domínio do e-mail precisa receber e-mail (registro MX).
// 3. Campo-isca escondido (website): gente não vê e não preenche; robô preenche.
// 4. Bilhete do formulário: o cadastro só vale entre 3 s e 2 h depois de a tela abrir.
// 5. No máximo 3 contas por IP em 24 h (contadas na auditoria, ação signup.register).
// Tudo roda ANTES de criar a clínica e antes de qualquer chamada ao Asaas.

export class SignupGuardError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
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

// Ninguém se cadastra com e-mail do próprio DentalPos/WMundi pela tela: contas da equipe são criadas por script/SQL
const OWN_DOMAINS = ['dentalpos.com.br', 'dentalpos.com', 'wmundi.com', 'wmundi.com.br']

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
  if (matches(domain, OWN_DOMAINS)) throw new SignupGuardError('Este e-mail não pode ser usado no cadastro. Use o seu e-mail pessoal ou o da clínica.')
  if (matches(domain, DISPOSABLE)) throw new SignupGuardError('E-mail temporário não é aceito. Use um e-mail que você acessa sempre: é por ele que chegam os avisos do seu teste.')
  if (!(await receivesEmail(domain))) throw new SignupGuardError('Este domínio de e-mail não existe ou não recebe mensagens. Confira se digitou certo.')
}

// Campo-isca: a tela esconde o campo "website"; quem preencher é robô. Responde como erro comum, sem explicar.
export function assertNoHoneypot(value: unknown) {
  if (typeof value === 'string' && value.trim() !== '') throw new SignupGuardError('Não foi possível concluir o cadastro. Recarregue a página e tente de novo.')
}

// Bilhete do formulário: "<emitido em ms>.<assinatura>"
const MIN_MS = 3_000
const MAX_MS = 2 * 60 * 60_000

function formKey() {
  return createHash('sha256').update(`form-token:${process.env.JWT_SECRET ?? 'dev'}`).digest()
}
function sign(ts: string) {
  return createHmac('sha256', formKey()).update(ts).digest('base64url')
}

export function issueFormToken() {
  const ts = String(Date.now())
  return `${ts}.${sign(ts)}`
}

export function assertFormToken(token: unknown, now = Date.now()) {
  const again = new SignupGuardError('A página ficou aberta tempo demais ou foi enviada rápido demais. Recarregue a página e tente de novo.')
  if (typeof token !== 'string' || !/^\d{13}\.[\w-]{43}$/.test(token)) throw again
  const [ts, sig] = token.split('.')
  const expected = Buffer.from(sign(ts))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw again
  const age = now - Number(ts)
  if (age < MIN_MS || age > MAX_MS) throw again
}

export const SIGNUP_IP_LIMIT = 3

export async function assertIpQuota(ip: string) {
  const since = new Date(Date.now() - 24 * 60 * 60_000)
  const rows = await prisma.auditLog.findMany({
    where: { module: 'signup', action: 'signup.register', ipAddress: ip, createdAt: { gte: since } },
    select: { clinicId: true },
    take: 50,
  })
  if (rows.length < SIGNUP_IP_LIMIT) return
  // Tentativa que falhou no cartão (FALHOU) não conta: quem errou o cartão pode tentar de novo.
  const valid = await prisma.platformSubscription.count({ where: { clinicId: { in: rows.map(r => r.clinicId) }, status: { not: 'FALHOU' } } })
  if (valid >= SIGNUP_IP_LIMIT) throw new SignupGuardError('Muitas contas criadas a partir desta conexão hoje. Tente amanhã ou fale com o suporte do DentalPos por e-mail.', 429)
}

// Registra a conta criada (alimenta o limite por IP e deixa o IP como prova).
export async function recordSignup(clinicId: string, tenantId: string, userId: string | null, ip: string, userAgent?: string) {
  await prisma.auditLog.create({
    data: { clinicId, tenantId, actorId: userId, module: 'signup', action: 'signup.register', entityType: 'clinic', entityId: clinicId, summary: 'Cadastro pela tela /cadastro', ipAddress: ip, userAgent: userAgent?.slice(0, 300) ?? null },
  }).catch(err => console.error('Falha ao registrar auditoria do cadastro:', err instanceof Error ? err.message : err))
}

export async function runSignupGuard(input: { email: string; website?: unknown; formToken?: unknown }, ip: string) {
  assertNoHoneypot(input.website)
  assertFormToken(input.formToken)
  await assertIpQuota(ip)
  await assertAcceptableEmail(input.email)
}
