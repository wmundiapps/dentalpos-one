// Filtro de texto público (playbook item 6): rede acadêmica e Mercado. Termos de odontologia e saúde não são bloqueados.
function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[0@4]/g, (m) => (m === '0' ? 'o' : 'a')).replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[5$]/g, 's').replace(/7/g, 't')
}

const BLOCKED = [
  'porno', 'pornografia', 'pornografico', 'nudes', 'xvideos', 'pornhub', 'onlyfans', 'putaria', 'puta', 'putas', 'garota de programa',
  'garoto de programa', 'acompanhante sexual', 'punheta', 'siririca', 'boquete', 'buceta', 'xoxota', 'piroca', 'caralho', 'foder', 'fodase',
  'foda se', 'arrombado', 'arrombada', 'cuzao', 'vagabunda', 'desgracado', 'filho da puta', 'fdp',
]
const WORD_RE = new RegExp(`(^|[^a-z])(${BLOCKED.map((w) => w.replace(/ /g, '[^a-z]{0,2}')).join('|')})(?=$|[^a-z])`)
const URL_RE = /(https?:\/\/|www\.|wa\.me|\b[a-z0-9-]+\.(com|net|org|br|io|me|app|link|site|online|store)\b)/i
const MAIL_RE = /[a-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[a-z0-9-]+\s*\.\s*[a-z]{2,}/i
const PHONE_RE = /(\(?\b\d{2}\)?[\s.-]*9?\d{4}[\s.-]?\d{4}\b)|(\b9\d{4}[\s.-]?\d{4}\b)/

// Devolve a mensagem de recusa ou null. noContact: também barra telefone, e-mail e link.
export function textProblem(texts: Array<string | null | undefined>, noContact = false): string | null {
  for (const text of texts) {
    if (!text) continue
    if (WORD_RE.test(normalize(text))) return 'O texto tem palavra imprópria. Revise e tente de novo.'
    if (noContact && (URL_RE.test(text) || MAIL_RE.test(text) || PHONE_RE.test(text))) return 'Não coloque telefone, e-mail ou link no texto: o contato é liberado pelo próprio sistema.'
  }
  return null
}
