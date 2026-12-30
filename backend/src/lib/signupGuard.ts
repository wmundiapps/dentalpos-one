import { promises as dns } from 'dns'
import { prisma } from './prisma'

// Antirrobô do cadastro (item 13 do playbook do ClubeFaz, adaptado ao DentalPos).
// 1) e-mail descartável e domínios do próprio sistema são recusados;
// 2) o domínio do e-mail precisa receber e-mail (MX, com A como alternativa);
// 3) cota de cadastros por IP em 24 h, contada na auditoria (sobrevive a reinício e a várias instâncias).

const DISPOSABLE = new Set([
  'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamail.biz', 'guerrillamail.de', 'guerrillamailblock.com', 'sharklasers.com', 'grr.la', 'spam4.me',
  'yopmail.com', 'yopmail.fr', 'yopmail.net', 'cool.fr.nf', 'jetable.fr.nf', 'nospam.ze.tc', 'nomail.xl.cx', 'mega.zik.dj', 'speed.1s.fr', 'courriel.fr.nf', 'moncourrier.fr.nf', 'monemail.fr.nf', 'monmail.fr.nf',
  'mailinator.com', 'mailinator.net', 'mailinator2.com', 'notmailinator.com', 'reallymymail.com', 'binkmail.com', 'bobmail.info', 'chammy.info', 'devnullmail.com', 'letthemeatspam.com', 'mailinater.com', 'safetymail.info', 'sogetthis.com', 'spamhereplease.com', 'streetwisemail.com', 'suremail.info', 'thisisnotmyrealemail.com', 'tradermail.info', 'veryrealemail.com', 'zippymail.info',
  'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'tempmail.net', 'tempmail.dev', 'tempmailo.com', 'tempmailaddress.com', 'tempinbox.com', 'tempail.com', 'tempr.email', 'tempmailer.com', 'tmpmail.net', 'tmpmail.org', 'tmail.ws', 'tmails.net',
  '10minutemail.com', '10minutemail.net', '10minutemail.org', '10minemail.com', '20minutemail.com', '30minutemail.com', '60minutemail.com', 'minutemail.com', 'mintemail.com',
  'trashmail.com', 'trashmail.net', 'trashmail.de', 'trashmail.org', 'trashmail.io', 'trash-mail.com', 'trash-mail.de', 'trashmail.at', 'trashmail.me', 'wegwerfmail.de', 'wegwerfmail.net', 'wegwerfmail.org',
  'getnada.com', 'nada.email', 'nada.ltd', 'maildrop.cc', 'mailnesia.com', 'mailcatch.com', 'mailnull.com', 'mailsac.com', 'mailtothis.com', 'mohmal.com', 'mytemp.email', 'mytrashmail.com',
  'mail.tm', 'mail.gw', '1secmail.com', '1secmail.net', '1secmail.org', 'esiix.com', 'wwjmp.com', 'xojxe.com', 'yoggm.com', 'kzccv.com', 'qiott.com', 'wuuvo.com', 'icznn.com', 'ezztt.com',
  'dispostable.com', 'discard.email', 'discardmail.com', 'discardmail.de', 'throwawaymail.com', 'throwam.com', 'fakeinbox.com', 'fakemail.net', 'fakemailgenerator.com', 'emailfake.com', 'email-fake.com', 'fake-box.com',
  'emailondeck.com', 'burnermail.io', 'anonbox.net', 'anonymbox.com', 'spambox.us', 'spambog.com', 'spambog.de', 'spambog.ru', 'spamgourmet.com', 'spamfree24.org', 'spamex.com', 'spamevader.com', 'spaml.com', 'spaml.de', 'mailmetrash.com', 'mailzilla.org',
  'harakirimail.com', 'inboxbear.com', 'inboxkitten.com', 'getairmail.com', 'airmail.cc', 'mailpoof.com', 'mailforspam.com', 'mailexpire.com', 'mailtemp.info', 'mail-temporaire.fr', 'jourrapide.com', 'rhyta.com', 'dayrep.com', 'einrot.com', 'cuvox.de', 'armyspy.com', 'fleckens.hu', 'gustr.com', 'superrito.com', 'teleworm.us',
  'cs.email', 'dropmail.me', 'emltmp.com', 'owlymail.com', 'luxusmail.org', 'crazymailing.com', 'fexbox.org', 'fexpost.com', 'fextemp.com', 'tafmail.com', 'moakt.com', 'moakt.cc', 'disbox.net', 'disbox.org', 'bccto.me', 'linshiyouxiang.net', 'zetmail.com', 'incognitomail.org', 'instantemailaddress.com', 'ihateyoualot.info', 'imgof.com', 'mailbox92.biz',
])

// Domínios do próprio sistema: ninguém se cadastra com e-mail da casa (evita contas de teste e falsificação).
const OWN_DOMAINS = ['dentalpos.com.br', 'completodonto.com.br', 'wmundi.com', 'wmundi.com.br', 'clubefaz.com.br', 'tecnoimplante.com.br']

export class SignupGuardError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

const domainOf = (email: string) => String(email || '').trim().toLowerCase().split('@').pop() || ''
const matches = (domain: string, list: Iterable<string>) => {
  for (const d of list) if (domain === d || domain.endsWith(`.${d}`)) return true
  return false
}

export const isDisposableEmail = (email: string) => matches(domainOf(email), DISPOSABLE)
export const isOwnDomainEmail = (email: string) => matches(domainOf(email), OWN_DOMAINS)

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    p.then((v) => { clearTimeout(t); resolve(v) }, (e) => { clearTimeout(t); reject(e) })
  })
}

// Só recusa quando o DNS diz com clareza que o domínio não existe ou não recebe e-mail;
// falha de rede ou tempo esgotado deixa passar (não se perde cliente verdadeiro por instabilidade de DNS).
export async function receivesEmail(domain: string): Promise<boolean> {
  const notFound = (e: any) => e && (e.code === 'ENOTFOUND' || e.code === 'ENODATA')
  try {
    const mx = await withTimeout(dns.resolveMx(domain), 3000)
    if (mx.length > 0) return true
  } catch (e) {
    if (!notFound(e)) return true
  }
  try {
    const a = await withTimeout(dns.resolve4(domain), 3000)
    return a.length > 0
  } catch (e) {
    return !notFound(e)
  }
}

export async function assertAcceptableEmail(email: string): Promise<void> {
  const clean = String(email || '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new SignupGuardError('Informe um e-mail válido.')
  if (isOwnDomainEmail(clean)) throw new SignupGuardError('Use o seu e-mail pessoal ou profissional para o cadastro.')
  if (isDisposableEmail(clean)) throw new SignupGuardError('E-mail temporário não é aceito. Use o seu e-mail de uso diário.')
  if (!(await receivesEmail(domainOf(clean)))) throw new SignupGuardError('Esse e-mail não parece existir. Confira se digitou certo.')
}

// Cota de cadastros por IP em 24 h, contada na auditoria (registrada por recordSignup).
export const SIGNUP_ACTION = 'signup.created'
const IP_QUOTA = Number(process.env.SIGNUP_IP_QUOTA_24H || 3)

export async function assertIpQuota(ip: string): Promise<void> {
  if (!ip || ip === 'unknown') return
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const used = await prisma.auditLog.count({ where: { action: SIGNUP_ACTION, ipAddress: ip, createdAt: { gte: since } } })
  if (used >= IP_QUOTA) throw new SignupGuardError('Muitos cadastros partiram deste endereço hoje. Tente amanhã ou fale com o suporte do CompletoDonto.', 429)
}

export async function recordSignup(clinicId: string, ip: string, via: string, userAgent?: string): Promise<void> {
  try {
    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { tenantId: true } })
    if (!clinic) return
    await prisma.auditLog.create({ data: { clinicId, tenantId: clinic.tenantId, module: 'CADASTRO', action: SIGNUP_ACTION, entityType: 'Clinic', entityId: clinicId, summary: `Novo cadastro (${via})`, ipAddress: ip, userAgent } })
  } catch (error) {
    console.error('Falha ao registrar o cadastro na auditoria:', error instanceof Error ? error.message : 'erro')
  }
}
