import { promises as dns } from 'dns'
import type { Request } from 'express'

import { prisma } from './prisma'

// Antirrobô do cadastro (adaptado do ClubeFaz, item 13 do playbook). Completa o que o DentalPos já tinha
// (conta anti-robô assinada, 3 s mínimos, campo escondido, limite por hora):
// 1. recusa e-mail descartável e os domínios do próprio sistema;
// 2. exige domínio que receba e-mail;
// 3. no máximo SIGNUP_MAX_PER_IP (padrão 3) contas por IP em 24 h, contadas na auditoria (vale entre reinícios do servidor).

export class SignupGuardError extends Error {
  constructor(message: string, public status = 400) { super(message) }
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

// Contas da equipe não nascem pela tela pública.
const OWN_DOMAINS = ['dentalpos.com.br', 'completodonto.com.br']

const domainOf = (email: string) => email.slice(email.lastIndexOf('@') + 1).toLowerCase()

function matches(domain: string, list: Iterable<string>) {
  for (const d of list) if (domain === d || domain.endsWith(`.${d}`)) return true
  return false
}

// Sem registro MX (nem A) o domínio não recebe e-mail. Falha de DNS que não seja "não existe" deixa passar.
async function receivesEmail(domain: string) {
  const timeout = new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 3000).unref())
  try {
    const mx = await Promise.race([dns.resolveMx(domain), timeout])
    if (mx === 'timeout' || mx.length) return true
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code
    if (code !== 'ENOTFOUND' && code !== 'ENODATA') return true
  }
  try {
    const a = await Promise.race([dns.resolve4(domain), timeout])
    return a === 'timeout' || a.length > 0
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code
    return code !== 'ENOTFOUND' && code !== 'ENODATA'
  }
}

export async function assertAcceptableEmail(raw: unknown) {
  const email = String(raw || '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new SignupGuardError('Informe um e-mail válido.')
  const domain = domainOf(email)
  if (matches(domain, OWN_DOMAINS)) throw new SignupGuardError('Este e-mail não pode ser usado no cadastro. Use o seu e-mail pessoal ou o da clínica.')
  if (matches(domain, DISPOSABLE)) throw new SignupGuardError('E-mail temporário não é aceito. Use um e-mail que você acessa sempre.')
  if (!(await receivesEmail(domain))) throw new SignupGuardError('Este domínio de e-mail não existe ou não recebe mensagens. Confira se digitou certo.')
}

// Na Vercel o x-real-ip é preenchido pela própria plataforma; fora dela vale o IP que o Express enxerga.
export function clientIp(req: Request) {
  const real = process.env.VERCEL ? String(req.headers['x-real-ip'] || '').trim() : ''
  return real || req.ip || req.socket.remoteAddress || 'unknown'
}

const SIGNUP_ACTION = 'signup.public'

export async function assertIpQuota(ip: string) {
  if (ip === 'unknown') return
  const max = Number(process.env.SIGNUP_MAX_PER_IP || 3)
  const since = new Date(Date.now() - 24 * 60 * 60_000)
  const count = await prisma.auditLog.count({ where: { action: SIGNUP_ACTION, ipAddress: ip, createdAt: { gte: since } } })
  if (count >= max) throw new SignupGuardError('Muitas contas criadas a partir desta conexão hoje. Tente amanhã ou fale com o suporte.', 429)
}

export async function guardSignup(req: Request, email: unknown) {
  await assertIpQuota(clientIp(req))
  await assertAcceptableEmail(email)
}

export async function recordSignup(req: Request, clinicId: string) {
  try {
    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { tenantId: true } })
    if (!clinic) return
    await prisma.auditLog.create({
      data: { clinicId, tenantId: clinic.tenantId, module: 'SIGNUP', action: SIGNUP_ACTION, ipAddress: clientIp(req), userAgent: String(req.headers['user-agent'] || '').slice(0, 300) },
    })
  } catch (error) {
    console.error('Registro do cadastro na auditoria:', error instanceof Error ? error.message : 'erro')
  }
}
