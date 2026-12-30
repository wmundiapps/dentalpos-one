// Domínios de e-mail descartável/temporário (gerador de caixa de 10 minutos). Lista pequena e direta:
// cobre os serviços mais usados por robôs de cadastro; não é (nem tenta ser) uma lista exaustiva.
// Item 13 do playbook de reaproveitar (wmundiapps/ifaco, docs/PLAYBOOK-reaproveitar.md).
export const DOMINIOS_EMAIL_DESCARTAVEL = new Set<string>([
  '10minutemail.com', '10minutemail.net', '20minutemail.com', '33mail.com', 'anonaddy.com',
  'bccto.me', 'burnermail.io', 'byom.de', 'dispostable.com', 'dropmail.me', 'emailondeck.com',
  'fakeinbox.com', 'fakemailgenerator.com', 'getairmail.com', 'getnada.com', 'guerrillamail.biz',
  'guerrillamail.com', 'guerrillamail.de', 'guerrillamail.info', 'guerrillamail.net', 'guerrillamail.org',
  'guerrillamailblock.com', 'harakirimail.com', 'inboxbear.com', 'incognitomail.com', 'jetable.org',
  'mailcatch.com', 'maildrop.cc', 'mailinator.com', 'mailinator.net', 'mailinator2.com', 'mailnesia.com',
  'mailnull.com', 'mailsac.com', 'mintemail.com', 'moakt.com', 'mohmal.com', 'mytemp.email',
  'nada.email', 'notsharingmy.info', 'nwytg.com', 'onewaymail.com', 'owlymail.com', 'pokemail.net',
  'punkass.com', 'sharklasers.com', 'spam4.me', 'spamgourmet.com', 'spambog.com', 'spamherelots.com',
  'spamthisplease.com', 'superrito.com', 'tempail.com', 'tempinbox.com', 'tempmail.com', 'temp-mail.org',
  'tempmailaddress.com', 'tempmailo.com', 'temporary-mail.net', 'temporaryemail.net', 'temporaryinbox.com',
  'thankyou2010.com', 'throwawaymail.com', 'trashmail.com', 'trashmail.net', 'trashmail.ws', 'trbvm.com',
  'trbvn.com', 'tyldd.com', 'wegwerfemail.de', 'wegwerfmail.de', 'wegwerfmail.net', 'wegwerfmail.org',
  'yopmail.com', 'yopmail.fr', 'yopmail.net', 'mail-temporaire.fr', 'discard.email', 'discardmail.com',
  'emailtemporario.com.br', 'emailfake.com', 'fakemail.net', 'luxusmail.org', 'mohmal.im', 'moakt.ws',
  'one-time.email', 'tempmail.dev', 'tempmail.plus', 'cooro.in', 'minuteinbox.com',
])

export function eDominioDescartavel(email: string): boolean {
  const dominio = String(email || '').trim().toLowerCase().split('@')[1] || ''
  return DOMINIOS_EMAIL_DESCARTAVEL.has(dominio)
}
