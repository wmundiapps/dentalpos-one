// Antirrobo no cadastro (playbook ClubeFaz, item 13), adaptado ao DentalPos.
// Protege /billing/signup (teste de 30 dias) e /demo/register. Camadas:
//  1) e-mail descartavel ou do proprio sistema e recusado;
//  2) o dominio do e-mail precisa receber e-mail (registro MX);
//  3) campo-isca "website" (escondido na tela: so robo preenche);
//  4) bilhete assinado do formulario (GET /billing/form-token): o cadastro so vale entre 3 s e 2 h depois de a tela abrir;
//  5) no maximo SIGNUP_MAX_PER_IP contas por IP em 24 h (contadas na auditoria, modulo "signup");
//  6) nada vai ao meio de pagamento antes do e-mail confirmado (ver confirmacao de e-mail abaixo).
import { createHmac, randomBytes, timingSafeEqual } from 'crypto'
import { promises as dns } from 'dns'
import { prisma } from './prisma'
import { hasBadWord, hasContactData } from './contentFilter'

export class SignupBlockedError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

// Mensagem unica para robo: nao ensina qual camada barrou.
const GENERIC = 'Não foi possível concluir o cadastro agora. Confira os dados e tente de novo em alguns minutos.'

const DISPOSABLE = new Set((
  '10minutemail.com 10minutemail.net 10minutemail.org 10minemail.com 20minutemail.com 20minutemail.it 33mail.com 7tags.com ' +
  'airmail.cc anonbox.net anonaddy.me anonymbox.com armyspy.com binkmail.com bobmail.info bugmenot.com burnermail.io byom.de ' +
  'cellurl.com chammy.info clrmail.com cock.li cool.fr.nf courriel.fr.nf crazymailing.com cuvox.de dayrep.com deadaddress.com ' +
  'discard.email discardmail.com discardmail.de disposable.com disposableaddress.com disposableemailaddresses.com dispostable.com ' +
  'dodgit.com dontreg.com dropmail.me dumpmail.de dwse.edu.pl e4ward.com easytrashmail.com einrot.com emailondeck.com emailfake.com ' +
  'emailsensei.com emailtemporanea.com emailtemporanea.net emailtemporar.ro emailtemporario.com.br emailto.de emkei.cz ' +
  'ephemail.net etranquil.com explodemail.com fakeinbox.com fakemail.fr fakemailgenerator.com fastacura.com fastchevy.com ' +
  'fastmazda.com filzmail.com fixmail.tk fleckens.hu flurred.com fr33mail.info frapmail.com fudgerub.com getairmail.com ' +
  'getnada.com getonemail.com gettempmail.com girlsundertheinfluence.com gishpuppy.com great-host.in grr.la guerrillamail.biz ' +
  'guerrillamail.com guerrillamail.de guerrillamail.info guerrillamail.net guerrillamail.org guerrillamailblock.com gustr.com ' +
  'harakirimail.com hidemail.de hmamail.com hochsitze.com hulapla.de imgof.com imstations.com incognitomail.com inboxbear.com ' +
  'inboxalias.com inboxkitten.com incognitomail.net instant-mail.de jetable.org jourrapide.com kasmail.com keepmymail.com ' +
  'killmail.com klassmaster.com kulturbetrieb.info kurzepost.de lackmail.ru lifebyfood.com link2mail.net litedrop.com lookugly.com ' +
  'lopl.co.cc lortemail.dk lroid.com m4ilweb.info mail-temporaire.fr mail.mezimages.net mail.tm mail2rss.org mail333.com ' +
  'mailbox92.biz mailcatch.com maildrop.cc maildrop.cf maildx.com mailexpire.com mailforspam.com mailfreeonline.com mailguard.me ' +
  'mailin8r.com mailinater.com mailinator.com mailinator.net mailinator2.com mailmate.com mailme.lv mailmetrash.com mailmoat.com ' +
  'mailnator.com mailnesia.com mailnull.com mailpick.biz mailrock.biz mailscrap.com mailshell.com mailsiphon.com mailslite.com ' +
  'mailtemp.info mailtome.de mailtothis.com mailtrash.net mailzilla.com makemetheking.com mbx.cc meltmail.com messagebeamer.de ' +
  'mintemail.com moakt.com moncourrier.fr.nf monemail.fr.nf monmail.fr.nf mt2009.com mt2014.com mytemp.email mytempemail.com ' +
  'mytrashmail.com nepwk.com nervmich.net nervtmich.net netmails.com netmails.net no-spam.ws nobulk.com noclickemail.com ' +
  'nogmailspam.info nomail.xl.cx nomail2me.com nospam.ze.tc nospam4.us nospamfor.us notmailinator.com nowmymail.com objectmail.com ' +
  'obobbo.com oneoffemail.com onewaymail.com opayq.com ordinaryamerican.net owlpic.com pjjkp.com plexolan.de poofy.org ' +
  'pookmail.com privacy.net proxymail.eu punkass.com putthisinyourspamdatabase.com quickinbox.com rcpt.at recode.me recursor.net ' +
  'regbypass.com rhyta.com rmqkr.net rppkn.com safe-mail.net safetymail.info safetypost.de sandelf.de saynotospams.com ' +
  'selfdestructingmail.com sharklasers.com shieldedmail.com shitmail.me shiftmail.com sneakemail.com snkmail.com sofimail.com ' +
  'sogetthis.com soodonims.com spam.la spam.su spam4.me spamarrest.com spamavert.com spambob.com spambog.com spambox.us ' +
  'spamcero.com spamcorptastic.com spamday.com spamex.com spamfree24.com spamfree24.de spamgourmet.com spamherelots.com ' +
  'spamhereplease.com spamhole.com spamify.com spaminator.de spamkill.info spaml.com spaml.de spammotel.com spamobox.com ' +
  'spamsalad.in spamslicer.com spamspot.com spamthis.co.uk spamtroll.net speed.1s.fr supergreatmail.com supermailer.jp ' +
  'suremail.info teleworm.com teleworm.us temp-mail.io temp-mail.org temp-mail.ru tempail.com tempe-mail.com tempemail.biz ' +
  'tempemail.co.za tempemail.com tempemail.net tempinbox.co.uk tempinbox.com tempmail.eu tempmail.it tempmail.net tempmail.us ' +
  'tempmaildemo.com tempmailer.com tempmailer.de tempomail.fr temporaryemail.net temporaryemail.us temporaryforwarding.com ' +
  'temporaryinbox.com temporarymailaddress.com tempthe.net thankyou2010.com thc.st thelimestones.com thisisnotmyrealemail.com ' +
  'throwam.com throwawayemailaddress.com throwawaymail.com tilien.com tmail.ws tmailinator.com tmpmail.net tmpmail.org ' +
  'toomail.biz topranklist.de tradermail.info trash-mail.at trash-mail.com trash-mail.de trash-mail.ga trash-mail.ml ' +
  'trash2009.com trashdevil.com trashemail.de trashmail.at trashmail.com trashmail.de trashmail.me trashmail.net trashmail.org ' +
  'trashmail.ws trashmailer.com trashymail.com trbvm.com tyldd.com uggsrock.com umail.net upliftnow.com uplipht.com venompen.com ' +
  'veryrealemail.com viditag.com viewcastmedia.com webemail.me webm4il.info wegwerfadresse.de wegwerfemail.de wegwerfmail.de ' +
  'wegwerfmail.net wegwerfmail.org wh4f.org whyspam.me willhackforfood.biz willselfdestruct.com winemaven.info wronghead.com ' +
  'wuzup.net wuzupmail.net xagloo.com xemaps.com xents.com xmaily.com xoxy.net yapped.net yeah.net yep.it yogamaven.com yopmail.com ' +
  'yopmail.fr yopmail.net yourdomain.com yuurok.com zehnminutenmail.de zippymail.info zoaxe.com zoemail.org'
).split(/\s+/).filter(Boolean))

// Dominios do proprio sistema: robo gera "qualquer@dentalpos.com.br". Contas internas nascem por SQL, nunca pelo formulario.
const OWN_DOMAINS = new Set((process.env.SIGNUP_BLOCKED_DOMAINS || '').split(/[\s,;]+/).filter(Boolean).concat([
  'dentalpos.com.br', 'dentalpos.com', 'completodonto.com.br', 'wmundi.com', 'wmundi.com.br', 'space-hour.com', 'clubefaz.com.br', 'example.com', 'example.org', 'test.com',
]).map(d => d.toLowerCase()))

export function emailDomain(email: string) {
  const at = email.lastIndexOf('@')
  return at < 0 ? '' : email.slice(at + 1).trim().toLowerCase().replace(/\.$/, '')
}

function domainIn(set: Set<string>, domain: string) {
  // Cobre subdominios (x.mailinator.com).
  const parts = domain.split('.')
  for (let i = 0; i < parts.length - 1; i++) if (set.has(parts.slice(i).join('.'))) return true
  return false
}

export const isDisposableEmail = (email: string) => domainIn(DISPOSABLE, emailDomain(email))
export const isOwnDomainEmail = (email: string) => domainIn(OWN_DOMAINS, emailDomain(email))

// ---------- dominio recebe e-mail? ----------
const mxCache = new Map<string, { ok: boolean; at: number }>()
export async function domainReceivesMail(domain: string, resolver: (d: string) => Promise<unknown[]> = d => dns.resolveMx(d)): Promise<boolean> {
  const hit = mxCache.get(domain)
  if (hit && Date.now() - hit.at < 3_600_000) return hit.ok
  let ok = true
  try {
    const list = await Promise.race([
      resolver(domain),
      new Promise<never>((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), 4000)),
    ])
    ok = Array.isArray(list) && list.length > 0
  } catch (e) {
    const code = (e as { code?: string }).code
    // Dominio inexistente ou sem MX: barra. Falha de DNS/rede (timeout, SERVFAIL): deixa passar para nao barrar cliente de verdade.
    ok = !(code === 'ENOTFOUND' || code === 'ENODATA' || code === 'NXDOMAIN')
  }
  mxCache.set(domain, { ok, at: Date.now() })
  return ok
}

// ---------- bilhete assinado do formulario ----------
const secret = () => process.env.SIGNUP_FORM_SECRET || process.env.JWT_SECRET || ''
const sign = (body: string) => createHmac('sha256', secret()).update(body).digest('base64url')
const sameSig = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }

export const FORM_MIN_MS = 3_000
export const FORM_MAX_MS = 2 * 3_600_000

export function issueFormToken(now = Date.now()) {
  if (!secret()) throw new Error('JWT_SECRET não configurado')
  const body = `${now}.${randomBytes(6).toString('base64url')}`
  return `${body}.${sign(`form:${body}`)}`
}

export function checkFormToken(token: unknown, now = Date.now()): 'ok' | 'invalid' | 'too_fast' | 'expired' {
  const t = String(token || '')
  const [ts, nonce, sig] = t.split('.')
  if (!ts || !nonce || !sig || !secret()) return 'invalid'
  if (!sameSig(sig, sign(`form:${ts}.${nonce}`))) return 'invalid'
  const age = now - Number(ts)
  if (!Number.isFinite(age) || age < 0) return 'invalid'
  if (age < FORM_MIN_MS) return 'too_fast'
  if (age > FORM_MAX_MS) return 'expired'
  return 'ok'
}

// ---------- limite por IP (auditoria) ----------
export const SIGNUP_AUDIT_MODULE = 'signup'
export const SIGNUP_AUDIT_ACTIONS = ['TRIAL_STARTED', 'DEMO_STARTED']
const maxPerIp = () => Math.max(1, Number(process.env.SIGNUP_MAX_PER_IP || 3))
const ipAllowlist = () => new Set((process.env.SIGNUP_IP_ALLOWLIST || '').split(/[\s,;]+/).filter(Boolean))

export async function signupsFromIp(ip: string, since = new Date(Date.now() - 24 * 3_600_000)) {
  return prisma.auditLog.count({ where: { module: SIGNUP_AUDIT_MODULE, action: { in: SIGNUP_AUDIT_ACTIONS }, ipAddress: ip, createdAt: { gte: since } } })
}

// ---------- guarda completa ----------
export interface GuardInput { email: string; website?: unknown; formToken?: unknown; ip: string; texts?: Record<string, unknown> }
export interface GuardDeps { countByIp?: (ip: string) => Promise<number>; mx?: (domain: string) => Promise<boolean>; now?: number }

/** Lanca SignupBlockedError se algo indicar robo. Mensagens de e-mail sao especificas (o cliente de verdade precisa saber); o resto e generico. */
export async function guardSignup(input: GuardInput, deps: GuardDeps = {}) {
  const email = String(input.email || '').trim().toLowerCase()
  if (String(input.website ?? '').trim() !== '') throw new SignupBlockedError(400, GENERIC) // campo-isca
  const ticket = checkFormToken(input.formToken, deps.now)
  if (ticket === 'invalid') throw new SignupBlockedError(400, GENERIC)
  if (ticket === 'too_fast') throw new SignupBlockedError(429, 'Calma! Confira os dados e envie de novo em alguns segundos.')
  if (ticket === 'expired') throw new SignupBlockedError(400, 'O formulário ficou aberto por muito tempo. Atualize a página e preencha de novo.')
  if (isOwnDomainEmail(email)) throw new SignupBlockedError(400, 'Use o seu e-mail pessoal ou profissional para o cadastro.')
  if (isDisposableEmail(email)) throw new SignupBlockedError(400, 'E-mails temporários não são aceitos. Use um e-mail que você consulte de verdade.')
  // Filtro de texto (item 6): nomes e clinica sem palavrao nem link/telefone (robo costuma colar propaganda).
  for (const [label, v] of Object.entries(input.texts || {})) {
    const s = String(v ?? '')
    if (hasBadWord(s) || hasContactData(s)) throw new SignupBlockedError(400, `O campo "${label}" tem conteúdo que não aceitamos. Confira e escreva só o nome.`)
  }
  const mx = deps.mx || (d => domainReceivesMail(d))
  if (!(await mx(emailDomain(email)))) throw new SignupBlockedError(400, 'Não encontramos esse domínio de e-mail. Confira se digitou certo.')
  if (!ipAllowlist().has(input.ip)) {
    const count = await (deps.countByIp || signupsFromIp)(input.ip)
    if (count >= maxPerIp()) throw new SignupBlockedError(429, 'Muitos cadastros deste computador/rede nas últimas 24 horas. Tente amanhã ou fale com o suporte.')
  }
}

// ---------- confirmacao de e-mail (nada vai ao meio de pagamento antes dela) ----------
// Sem coluna nova: o token e assinado (HMAC) e a confirmacao fica na auditoria (modulo "signup", acao EMAIL_CONFIRMED).
export const CONFIRM_TTL_MS = 7 * 24 * 3_600_000

export function issueEmailConfirmToken(clinicId: string, email: string, now = Date.now()) {
  if (!secret()) throw new Error('JWT_SECRET não configurado')
  const body = Buffer.from(JSON.stringify({ c: clinicId, e: email.toLowerCase(), x: now + CONFIRM_TTL_MS })).toString('base64url')
  return `${body}.${sign(`confirm:${body}`)}`
}

export function readEmailConfirmToken(token: unknown, now = Date.now()): { clinicId: string; email: string } | null {
  const [body, sig] = String(token || '').split('.')
  if (!body || !sig || !secret() || !sameSig(sig, sign(`confirm:${body}`))) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (!p?.c || !p?.e || !(Number(p.x) > now)) return null
    return { clinicId: String(p.c), email: String(p.e) }
  } catch { return null }
}

export async function isEmailConfirmed(clinicId: string) {
  return (await prisma.auditLog.count({ where: { clinicId, module: SIGNUP_AUDIT_MODULE, action: 'EMAIL_CONFIRMED' } })) > 0
}

export async function confirmEmail(token: unknown, ip: string, userAgent?: string) {
  const t = readEmailConfirmToken(token)
  const bad = 'Link inválido ou vencido. Peça um novo link em Configurações > Minha assinatura.'
  if (!t) throw new SignupBlockedError(400, bad)
  const admin = await prisma.user.findFirst({ where: { clinicId: t.clinicId, email: t.email, isActive: true }, select: { id: true, tenantId: true } })
  if (!admin) throw new SignupBlockedError(400, bad)
  if (!(await isEmailConfirmed(t.clinicId))) {
    await prisma.auditLog.create({ data: { clinicId: t.clinicId, tenantId: admin.tenantId, actorId: admin.id, module: SIGNUP_AUDIT_MODULE, action: 'EMAIL_CONFIRMED', entityType: 'Clinic', entityId: t.clinicId, summary: 'E-mail do cadastro confirmado', ipAddress: ip, userAgent } })
  }
  return { clinicId: t.clinicId, email: t.email }
}
