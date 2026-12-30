import jwt from 'jsonwebtoken'
import { sendMail } from './followUpService'
import { promises as dns } from 'dns'
import { prisma } from '../lib/prisma'

// Antirrobô do cadastro (item 13 do playbook do ClubeFaz, wmundiapps/ifaco, adaptado em 30/12/2026).
// Já existia no DentalPos: conta assinada pelo servidor (anti-robô com tempo mínimo de 3 s e uso único), campo escondido
// e limite em memória por IP. Aqui entra o que faltava, valendo para TODA criação de teste (startTrial):
// 1. E-mail descartável e domínios do próprio sistema são recusados (contas da equipe nascem pelo suporte).
// 2. O domínio do e-mail precisa receber e-mail (registro MX ou A).
// 3. No máximo SIGNUP_MAX_PER_IP_24H contas (padrão 3) por IP em 24 h, contadas na auditoria (vale entre servidores).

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

const OWN_DOMAINS = ['dentalpos.com.br', 'completodonto.com.br', 'completodonto.com', 'revah.com.br']

// Provedores grandes: não precisam de consulta ao DNS (e nunca são barrados por uma falha momentânea do DNS)
const KNOWN_PROVIDERS = new Set([
  'gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.com.br', 'outlook.com', 'outlook.com.br', 'live.com', 'msn.com',
  'yahoo.com', 'yahoo.com.br', 'icloud.com', 'me.com', 'mac.com', 'uol.com.br', 'bol.com.br', 'terra.com.br', 'ig.com.br',
  'globo.com', 'globomail.com', 'r7.com', 'protonmail.com', 'proton.me', 'aol.com', 'zoho.com', 'gmx.com',
])

function extraBlocked() {
  return String(process.env.SIGNUP_BLOCKED_DOMAINS || '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean)
}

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
  const timeout = new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 3000))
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

export type SignupBlock = { status: number; message: string }

export async function emailBlock(email: string): Promise<SignupBlock | null> {
  const domain = domainOf(email)
  if (!domain || !domain.includes('.')) return { status: 400, message: 'Informe um e-mail válido.' }
  if (matches(domain, OWN_DOMAINS) || matches(domain, extraBlocked())) return { status: 400, message: 'Este e-mail não pode ser usado no cadastro. Use o seu e-mail pessoal ou do consultório.' }
  if (matches(domain, DISPOSABLE)) return { status: 400, message: 'E-mail temporário não é aceito. Use um e-mail que você acessa sempre: é por ele que chegam o acesso e os avisos do teste.' }
  if (!KNOWN_PROVIDERS.has(domain) && !(await receivesEmail(domain))) return { status: 400, message: 'Este domínio de e-mail não existe ou não recebe mensagens. Confira se digitou certo.' }
  return null
}

const SIGNUP_ACTION = 'SIGNUP_TRIAL'
const maxPerIp = () => { const n = Number(process.env.SIGNUP_MAX_PER_IP_24H); return Number.isFinite(n) && n > 0 ? n : 3 }
const countable = (ip: string) => Boolean(ip) && ip !== 'unknown'

export async function ipQuotaBlock(ip: string): Promise<SignupBlock | null> {
  if (!countable(ip)) return null
  const since = new Date(Date.now() - 24 * 60 * 60_000)
  const count = await prisma.auditLog.count({ where: { module: 'CADASTRO', action: SIGNUP_ACTION, ipAddress: ip, createdAt: { gte: since } } })
  if (count >= maxPerIp()) return { status: 429, message: 'Muitas contas criadas a partir desta conexão hoje. Tente amanhã ou fale com contato@dentalpos.com.br.' }
  return null
}

export async function signupBlock(email: string, ip: string): Promise<SignupBlock | null> {
  return (await emailBlock(email)) || (await ipQuotaBlock(ip))
}

// Grava o cadastro na auditoria (com o IP): conta para o limite diário e fica como prova se houver abuso.
export async function recordSignup(input: { clinicId: string; tenantId: string; ip: string; email: string; withCard: boolean }) {
  await prisma.auditLog.create({
    data: {
      clinicId: input.clinicId, tenantId: input.tenantId, module: 'CADASTRO', action: SIGNUP_ACTION,
      entityType: 'Clinic', entityId: input.clinicId, summary: input.withCard ? 'Teste criado com cartão' : 'Teste criado sem cartão',
      metadata: { emailDomain: domainOf(input.email) } as never, ipAddress: countable(input.ip) ? input.ip : null,
    },
  }).catch((e) => console.error('Auditoria do cadastro:', e instanceof Error ? e.message : e))
}

// ---------- confirmação do e-mail antes do meio de pagamento (item 13 do playbook) ----------
// Nenhum cliente é criado no Asaas para uma conta nova antes de o e-mail do cadastro ser confirmado.
// Vale para clínicas criadas a partir de EMAIL_CONFIRM_REQUIRED_FROM (as antigas seguem como estão).
// Confirmação guardada na flag EMAIL_CONFIRMED (sem tabela nova). O link só sai quando a pessoa tenta
// cadastrar o cartão ou pagar algo, e é reenviado no máximo a cada 10 minutos.

const CONFIRM_KEY = 'EMAIL_CONFIRMED'
const CONFIRM_FROM = () => new Date(process.env.EMAIL_CONFIRM_REQUIRED_FROM || '2026-12-30T00:00:00Z')
const API_PUBLIC = () => (process.env.MARKET_API_URL || 'https://api.completodonto.com.br/api').replace(/\/$/, '')
const confirmSecret = () => process.env.JWT_SECRET || 'dev-secret'

export class EmailNotConfirmedError extends Error {
  status = 403
}

export async function emailConfirmBlock(clinicId: string): Promise<string | null> {
  const clinic = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { id: true, tenantId: true, email: true, createdAt: true } })
  if (!clinic || clinic.createdAt < CONFIRM_FROM()) return null
  const flag = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: CONFIRM_KEY } } })
  if (flag?.enabled) return null
  const email = String(clinic.email || '').trim().toLowerCase()
  if (!email) return 'Confirme o e-mail da conta antes de cadastrar o pagamento. Fale com contato@dentalpos.com.br.'
  const sentAt = Number((flag?.metadata as { sentAt?: number } | null)?.sentAt || 0)
  if (Date.now() - sentAt > 10 * 60_000) {
    const token = jwt.sign({ k: 'confirm-email', c: clinicId, e: email }, confirmSecret(), { expiresIn: '7d' })
    const link = `${API_PUBLIC()}/billing/confirm-email?t=${encodeURIComponent(token)}`
    const ok = await sendMail(email, 'Confirme seu e-mail no CompletoDonto', [
      'Olá,', '',
      'Para cadastrar a forma de pagamento, confirme que este e-mail é seu abrindo o link abaixo:', link, '',
      'O link vale por 7 dias. Se não foi você quem criou a conta, ignore esta mensagem.', '',
      'Equipe CompletoDonto',
    ].join('\n'))
    if (ok) await prisma.tenantFeatureFlag.upsert({
      where: { clinicId_key: { clinicId, key: CONFIRM_KEY } }, update: { metadata: { sentAt: Date.now() } as never },
      create: { clinicId, tenantId: clinic.tenantId, key: CONFIRM_KEY, enabled: false, rolloutStage: 'GA', metadata: { sentAt: Date.now() } as never },
    })
  }
  return `Antes de cadastrar o pagamento, confirme seu e-mail: enviamos um link para ${email}. Abra o link e tente de novo.`
}

export async function assertEmailConfirmed(clinicId: string) {
  const msg = await emailConfirmBlock(clinicId)
  if (msg) throw new EmailNotConfirmedError(msg)
}

// Abre pelo link do e-mail. Só confirma se o e-mail da conta ainda for o mesmo do link.
export async function confirmEmailToken(token: string): Promise<boolean> {
  try {
    const p = jwt.verify(String(token || ''), confirmSecret()) as { k?: string; c?: string; e?: string }
    if (p.k !== 'confirm-email' || !p.c || !p.e) return false
    const clinic = await prisma.clinic.findUnique({ where: { id: p.c }, select: { tenantId: true, email: true } })
    if (!clinic || String(clinic.email || '').trim().toLowerCase() !== p.e) return false
    await prisma.tenantFeatureFlag.upsert({
      where: { clinicId_key: { clinicId: p.c, key: CONFIRM_KEY } }, update: { enabled: true, metadata: { confirmedAt: new Date().toISOString() } as never },
      create: { clinicId: p.c, tenantId: clinic.tenantId, key: CONFIRM_KEY, enabled: true, rolloutStage: 'GA', metadata: { confirmedAt: new Date().toISOString() } as never },
    })
    return true
  } catch { return false }
}
