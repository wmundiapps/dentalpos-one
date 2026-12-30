// Filtro de texto público (item 6 do playbook do ClubeFaz, wmundiapps/ifaco, adaptado em 30/12/2026).
// Usado na Rede acadêmica (perfil, publicação, comentário) e no Mercado (título e descrição de anúncio e vaga).
// Só recusa palavra imprópria. Contato (telefone, e-mail, link) é permitido aqui: o Mercado não intermedia e a
// rede é entre profissionais. Termos clínicos como "sexo" (do paciente) e "saúde sexual" ficaram fora da lista.

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[0@4]/g, (m) => ({ '0': 'o', '@': 'a', '4': 'a' } as Record<string, string>)[m])
    .replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[5$]/g, 's').replace(/7/g, 't')
}

// Palavras inteiras (depois de normalizar): pornografia, sexo pago e xingamento pesado.
const BLOCKED_WORDS = [
  'porno', 'pornografia', 'pornografico', 'nudes', 'xvideos', 'pornhub', 'onlyfans',
  'putaria', 'puta', 'putas', 'prostituta', 'prostituicao', 'garota de programa', 'garoto de programa', 'acompanhante sexual',
  'punheta', 'siririca', 'boquete', 'buceta', 'xoxota', 'piroca', 'caralho', 'foder', 'fodase',
  'foda se', 'arrombado', 'arrombada', 'cuzao', 'viado', 'vagabunda', 'desgracado', 'filho da puta', 'fdp',
]
const WORD_RE = new RegExp(`(^|[^a-z])(${BLOCKED_WORDS.map((w) => w.replace(/ /g, '[^a-z]{0,2}')).join('|')})(?=$|[^a-z])`)

export function hasImproperWord(text: string | null | undefined) {
  return Boolean(text) && WORD_RE.test(normalize(String(text)))
}

// Devolve a mensagem para a tela (ou null se estiver tudo certo).
export function improperTextMessage(fields: Record<string, string | null | undefined>) {
  for (const [label, value] of Object.entries(fields)) {
    if (hasImproperWord(value)) return `${label}: o texto tem palavra imprópria. Revise e tente de novo.`
  }
  return null
}
