// Filtro de texto (playbook item 6): recusa palavra imprópria e, onde pedido, dado de contato (anti-desvio).
// Usado nos textos livres dos formulários públicos (cadastro, busca de profissional). Testado para não pegar CEP, preço nem palavras comuns.
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Palavras inteiras (depois de tirar acentos). Lista curta e conservadora, para não barrar gente de verdade.
const BAD = new Set(['porra', 'caralho', 'puta', 'puto', 'viado', 'buceta', 'cacete', 'foder', 'fodase', 'foda-se', 'merda', 'cuzao', 'arrombado', 'vagabunda', 'vagabundo', 'otario', 'fdp', 'pqp', 'vsf', 'vtnc'])

export function hasBadWord(text: string) {
  return norm(text).split(/[^a-z0-9-]+/).some(w => w && BAD.has(w))
}

/** Telefone (10+ dígitos), e-mail, @rede, link ou "whatsapp/zap/telegram" — para campos que nunca devem trazer contato. */
export function hasContactData(text: string) {
  const t = norm(text)
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/.test(t)) return true
  if (/(https?:\/\/|www\.)\S+/.test(t)) return true
  if (/\b[a-z0-9-]+\.(com|net|org|br|io|me)\b/.test(t)) return true
  if (/(^|\s)@[a-z0-9._]{3,}/.test(t)) return true
  if (/\b(whats\s?app|zap|telegram|insta(gram)?|facebook)\b/.test(t)) return true
  const digits = t.replace(/(?<=\d)[\s().-]+(?=\d)/g, '')
  if (/\d{10,}/.test(digits)) return true // CEP tem 8 dígitos e preço tem poucos: não entram aqui
  return false
}

export class TextRejectedError extends Error {}

/** Lança erro amigável se o texto tiver palavra imprópria (e, com noContact, dado de contato). */
export function assertCleanText(label: string, text: string, opts: { noContact?: boolean } = {}) {
  if (hasBadWord(text)) throw new TextRejectedError(`O campo "${label}" tem palavras que não aceitamos. Reescreva sem elas.`)
  if (opts.noContact && hasContactData(text)) throw new TextRejectedError(`O campo "${label}" não pode ter telefone, e-mail, link ou rede social.`)
}
