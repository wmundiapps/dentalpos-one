import { promises as dns } from 'dns'
import { prisma } from '../lib/prisma'

// Antirrobô do cadastro (playbook item 13, 30/12/2026). Soma-se ao que já existe nos controladores
// (conta assinada pelo servidor, campo escondido, tempo mínimo e limite por hora):
// 1. recusa e-mail temporário e os domínios da própria empresa (contas da equipe são criadas por dentro);
// 2. o domínio do e-mail precisa receber e-mail (registro MX);
// 3. no máximo N contas por IP em 24 h, contadas na auditoria (vale em todas as instâncias do servidor).
export class SignupGuardError extends Error { constructor(message: string, public status = 400) { super(message) } }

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

const OWN_DOMAINS = ['completodonto.com.br', 'completodonto.com', 'dentalpos.com.br', 'wmundi.com']
const ACTION = 'user.register'
const maxPerIp = () => Number(process.env.SIGNUP_MAX_PER_IP) || 3

const matches = (domain: string, list: Iterable<string>) => { for (const d of list) if (domain === d || domain.endsWith(`.${d}`)) return true; return false }

// Falha de DNS que não seja "domínio não existe" deixa passar, para não travar gente de verdade.
async function receivesEmail(domain: string) {
  const limit = <T>(p: Promise<T>) => new Promise<T | 'timeout'>((resolve, reject) => {
    const timer = setTimeout(() => resolve('timeout'), 3000)
    p.then((v) => { clearTimeout(timer); resolve(v) }, (e) => { clearTimeout(timer); reject(e) })
  })
  try {
    const mx = await limit(dns.resolveMx(domain))
    if (mx === 'timeout' || mx.length) return true
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code !== 'ENOTFOUND' && code !== 'ENODATA') return true
  }
  try {
    const a = await limit(dns.resolve4(domain))
    return a === 'timeout' || a.length > 0
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    return code !== 'ENOTFOUND' && code !== 'ENODATA'
  }
}

export async function assertAcceptableEmail(email: unknown) {
  const value = String(email || '').trim().toLowerCase()
  const at = value.lastIndexOf('@')
  const domain = value.slice(at + 1)
  if (at < 1 || !domain.includes('.') || /\s/.test(value)) throw new SignupGuardError('Informe um e-mail válido.')
  if (matches(domain, OWN_DOMAINS)) throw new SignupGuardError('Este e-mail não pode ser usado no cadastro. Use o seu e-mail pessoal ou do consultório.')
  if (matches(domain, DISPOSABLE)) throw new SignupGuardError('E-mail temporário não é aceito. Use um e-mail que você acessa sempre.')
  if (!(await receivesEmail(domain))) throw new SignupGuardError('Este e-mail não recebe mensagens. Confira se digitou certo.')
}

export async function assertIpQuota(ip: string) {
  const count = await prisma.auditLog.count({ where: { action: ACTION, ipAddress: ip, createdAt: { gte: new Date(Date.now() - 86_400_000) } } })
  if (count >= maxPerIp()) throw new SignupGuardError('Muitas contas criadas a partir desta conexão hoje. Tente amanhã ou fale com o suporte.', 429)
}

export async function guardSignup(email: unknown, ip: string) {
  await assertIpQuota(ip)
  await assertAcceptableEmail(email)
}

// Fica na auditoria com o IP: é a base do limite de 24 h e serve para investigar ataques. Falha aqui não derruba o cadastro.
export async function recordSignup(clinicId: string, ip: string, userAgent?: string) {
  try {
    const user = await prisma.user.findFirst({ where: { clinicId }, select: { id: true, tenantId: true } })
    if (!user) return
    await prisma.auditLog.create({ data: { clinicId, tenantId: user.tenantId, actorId: user.id, module: 'auth', action: ACTION, ipAddress: ip, userAgent: userAgent?.slice(0, 300) } })
  } catch (error) { console.error('Auditoria do cadastro:', error instanceof Error ? error.message : 'erro') }
}
