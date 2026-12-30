// Filtro de texto público (item 6 do playbook do ClubeFaz, adaptado ao DentalPos).
// Usado no Indicador profissional: o texto que o paciente lê não pode ter palavra imprópria nem contato
// (telefone, e-mail, WhatsApp, rede social, link). O contato do profissional só vai por mensagem automática.

export class ContentRejected extends Error {
  status = 400
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[0@4]/g, m => ({ '0': 'o', '@': 'a', '4': 'a' })[m]!)
    .replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[5$]/g, 's').replace(/7/g, 't')
}

// Palavras inteiras (depois de normalizar). Lista curta e objetiva: pornografia, sexo pago e xingamento pesado.
const BLOCKED_WORDS = [
  'porno', 'pornografia', 'pornografico', 'nude', 'nudes', 'xvideos', 'pornhub', 'onlyfans', 'privacy',
  'putaria', 'puta', 'putas', 'prostituta', 'prostituicao', 'garota de programa', 'garoto de programa', 'acompanhante sexual',
  'sexo', 'sexual', 'transa', 'punheta', 'siririca', 'boquete', 'buceta', 'xoxota', 'piroca', 'caralho', 'foder', 'fodase',
  'foda se', 'arrombado', 'arrombada', 'cuzao', 'viado', 'vagabunda', 'desgracado', 'filho da puta', 'fdp',
]
const WORD_RE = new RegExp(`(^|[^a-z])(${BLOCKED_WORDS.map(w => w.replace(/ /g, '[^a-z]{0,2}')).join('|')})(?=$|[^a-z])`)

const URL_RE = /(https?:\/\/|www\.|wa\.me|\b[a-z0-9-]+\.(com|net|org|br|io|me|app|link|site|online|store)\b|\binstagram\b|\bfacebook\b|\btiktok\b|\btelegram\b)/i
const EMAIL_RE = /[a-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[a-z0-9-]+\s*\.\s*[a-z]{2,}/i
// Telefone com DDD (10 ou 11 dígitos, com ou sem separador) ou celular de 9 dígitos começando em 9. CEP (5+3) não casa.
const PHONE_RE = /(\(?\b\d{2}\)?[\s.-]*9?\d{4}[\s.-]?\d{4}\b)|(\b9\d{4}[\s.-]?\d{4}\b)|(\+?55[\s.-]*\(?\d{2}\)?[\s.-]*9?\d{4}[\s.-]?\d{4})/
const WHATS_RE = /\b(whats|whatsapp|zap|zapzap|wpp|me chama no|liga pra mim|ligue para|arroba|gmail|hotmail|outlook|yahoo)\b/

export type FilterIssue = 'improprio' | 'contato'

export function checkText(text: string | null | undefined, { allowContact = false } = {}): FilterIssue | null {
  if (!text) return null
  const n = normalize(text)
  if (WORD_RE.test(n)) return 'improprio'
  if (!allowContact && (URL_RE.test(text) || EMAIL_RE.test(text) || PHONE_RE.test(text) || WHATS_RE.test(n))) return 'contato'
  return null
}

// Para usar nas rotas: recusa com a mensagem certa para a tela
export function assertCleanText(fields: Record<string, string | null | undefined>, opts: { allowContact?: boolean } = {}) {
  for (const [label, value] of Object.entries(fields)) {
    const issue = checkText(value, opts)
    if (issue === 'improprio') throw new ContentRejected(`${label}: o texto tem palavra imprópria. Revise e tente de novo.`)
    if (issue === 'contato') {
      throw new ContentRejected(`${label}: não coloque telefone, e-mail, WhatsApp, rede social ou link. O seu contato nunca aparece para o paciente: ele pede e o DentalPos avisa você por mensagem.`)
    }
  }
}
