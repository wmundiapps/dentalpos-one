// Filtro de texto público da rede acadêmica (item 6 do playbook). Só xingamento e pornografia:
// palavras de uso clínico (sexo, sexual, nude, privacy) ficam de fora de propósito.
const normalize = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[0@4]/g, (m) => (m === '0' ? 'o' : 'a')).replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[5$]/g, 's').replace(/7/g, 't')

const BLOCKED = [
  'porno', 'pornografia', 'pornografico', 'xvideos', 'pornhub', 'onlyfans', 'putaria', 'puta', 'putas', 'garota de programa', 'garoto de programa',
  'punheta', 'siririca', 'boquete', 'buceta', 'xoxota', 'piroca', 'caralho', 'foder', 'fodase', 'foda se', 'arrombado', 'arrombada', 'cuzao', 'vagabunda', 'filho da puta', 'fdp',
]
const RE = new RegExp(`(^|[^a-z])(${BLOCKED.map((w) => w.replace(/ /g, '[^a-z]{0,2}')).join('|')})(?=$|[^a-z])`)

export const hasOffensiveText = (text: unknown) => RE.test(normalize(String(text ?? '')))
