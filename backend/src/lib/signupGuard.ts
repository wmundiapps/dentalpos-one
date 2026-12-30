import { promises as dns } from 'dns'
import { prisma } from './prisma'

// Antirrobô do cadastro (item 13 do playbook do ClubeFaz, adaptado em 30/12/2026). Soma-se ao que já existia
// (campo-isca, bilhete assinado, mínimo de 3 s e uso único, limite por IP na memória).
// Aqui entram: e-mail descartável, domínio sem MX e limite por IP que sobrevive a reinício (conta na auditoria).
export class SignupBlocked extends Error {}

const DISPOSABLE = new Set((
  'mailinator.com guerrillamail.com guerrillamail.net guerrillamail.org guerrillamail.biz guerrillamail.de sharklasers.com grr.la guerrillamailblock.com pokemail.net spam4.me ' +
  '10minutemail.com 10minutemail.net 10minutemail.org 20minutemail.com 20minutemail.it temp-mail.org temp-mail.io tempmail.com tempmail.net tempmail.dev tempmail.plus tempmailo.com tempmailaddress.com ' +
  'throwawaymail.com trashmail.com trashmail.net trashmail.de trashmail.io yopmail.com yopmail.fr yopmail.net cool.fr.nf jetable.org nospam.ze.tc nomail.xl.cx mega.zik.dj speed.1s.fr courriel.fr.nf moncourrier.fr.nf monemail.fr.nf monmail.fr.nf ' +
  'getnada.com nada.email nada.ltd dispostable.com maildrop.cc mailnesia.com mailcatch.com mailnull.com mytemp.email mohmal.com emailondeck.com fakeinbox.com fakemail.net fakemailgenerator.com ' +
  'getairmail.com anonbox.net anonymbox.com burnermail.io discard.email discardmail.com discardmail.de spambox.us spamgourmet.com spamex.com spamfree24.org spamhole.com spaml.com ' +
  'mintemail.com mt2015.com mailtemp.info mailtothis.com mailforspam.com inboxbear.com inboxkitten.com moakt.com moakt.cc tmail.ws tmailor.com tmpmail.org tmpmail.net tmpeml.com ' +
  'emailfake.com email-fake.com fakemailbox.com emkei.cz harakirimail.com incognitomail.org instantemailaddress.com jourrapide.com armyspy.com cuvox.de dayrep.com einrot.com fleckens.hu gustr.com rhyta.com superrito.com teleworm.us ' +
  'mailsac.com mail7.io mailpoof.com owlymail.com rcpt.at receiveee.com spambog.com spambog.de tempinbox.com tempr.email temporary-mail.net throwam.com wegwerfmail.de wegwerfmail.net wegwerfmail.org ' +
  'zeroe.ml 33mail.com 1secmail.com 1secmail.net 1secmail.org esiix.com wwjmp.com xojxe.com yoggm.com vjuum.com laafd.com txcct.com'
).split(/\s+/))

// Domínios do próprio sistema só são bloqueados se SIGNUP_BLOCK_OWN_DOMAINS=1 (as contas de teste da equipe usam e-mail da casa).
function ownDomains() {
  if (process.env.SIGNUP_BLOCK_OWN_DOMAINS !== '1') return new Set<string>()
  return new Set((process.env.SIGNUP_OWN_DOMAINS || 'dentalpos.com.br,completodonto.com.br,wmundi.com').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean))
}

export function emailDomain(email: string) { return String(email || '').trim().toLowerCase().split('@')[1] || '' }

export function emailRefused(email: string): string | null {
  const d = emailDomain(email)
  if (!d) return 'Informe um e-mail válido.'
  if (DISPOSABLE.has(d) || [...DISPOSABLE].some((x) => d.endsWith(`.${x}`))) return 'Use um e-mail permanente (e-mails temporários não são aceitos).'
  if (ownDomains().has(d)) return 'Este e-mail não pode ser usado no cadastro.'
  return null
}

// O domínio precisa receber e-mail (registro MX, ou A como alternativa). Falha da consulta (rede) não bloqueia.
export async function domainReceivesMail(domain: string): Promise<boolean> {
  const ask = async () => {
    try { const mx = await dns.resolveMx(domain); if (mx.length) return true } catch (e) { const c = (e as NodeJS.ErrnoException).code; if (c !== 'ENODATA' && c !== 'ENOTFOUND') return true }
    try { const a = await dns.resolve4(domain); return a.length > 0 } catch (e) {
      const c = (e as NodeJS.ErrnoException).code
      if (c !== 'ENODATA' && c !== 'ENOTFOUND') return true
      // Só recusa se o resolvedor está funcionando (um domínio conhecido responde); senão libera.
      try { await dns.resolveMx('gmail.com'); return false } catch { return true }
    }
  }
  return Promise.race([ask(), new Promise<boolean>((r) => setTimeout(() => r(true), 3000))])
}

const MODULE = 'CADASTRO', ACTION = 'SIGNUP_IP'
export const MAX_PER_IP_DAY = Number(process.env.SIGNUP_MAX_PER_IP_DAY || 5)

export async function checkSignup(email: string, ip: string) {
  const refused = emailRefused(email)
  if (refused) throw new SignupBlocked(refused)
  if (!(await domainReceivesMail(emailDomain(email)))) throw new SignupBlocked('Confira o e-mail: o domínio informado não recebe mensagens.')
  if (ip && ip !== 'unknown') {
    const n = await prisma.auditLog.count({ where: { module: MODULE, action: ACTION, ipAddress: ip, createdAt: { gte: new Date(Date.now() - 24 * 3600000) } } }).catch(() => 0)
    if (n >= MAX_PER_IP_DAY) throw new SignupBlocked('Muitos cadastros a partir desta conexão. Fale com o suporte pelo e-mail contato@dentalpos.com.br.')
  }
}

// Registra o cadastro (o IP fica como prova; anonimizar, nunca apagar).
export async function recordSignup(clinicId: string, tenantId: string, ip: string) {
  await prisma.auditLog.create({ data: { clinicId, tenantId, module: MODULE, action: ACTION, summary: 'Cadastro de teste criado', ipAddress: ip && ip !== 'unknown' ? ip : null } }).catch(() => null)
}
