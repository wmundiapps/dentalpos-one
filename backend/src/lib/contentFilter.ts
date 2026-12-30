// Filtro de texto público: anti-desvio de contato (item 6 do playbook de reaproveitar, wmundiapps/ifaco).
// Usado em qualquer texto que vai ficar visível para terceiros (ex.: avaliação de curso, item 12) para
// impedir que alguém combine negócio fora da plataforma (telefone, e-mail, WhatsApp, @usuário, link).
// Testado para NÃO pegar CEP, preço (R$ 123,45) nem frases comuns do dia a dia.

const RE_TELEFONE = /(?:\+?55\s?)?\(?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/
const RE_EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i
const RE_WHATSAPP_PALAVRA = /\b(whats ?app|zap ?zap|me\s*chama\s*(no|em)|chama\s*no\s*(zap|whats))\b/i
const RE_REDE_SOCIAL = /\b(instagram|insta|facebook|@\w{3,})\b/i
const RE_LINK = /\bhttps?:\/\/|\bwww\.\w/i

export interface ProblemaTexto {
  motivo: 'TELEFONE' | 'EMAIL' | 'WHATSAPP' | 'REDE_SOCIAL' | 'LINK'
  trecho: string
}

/** Retorna o primeiro problema encontrado, ou null se o texto estiver limpo. */
export function problemaNoTexto(texto: string): ProblemaTexto | null {
  const t = String(texto || '')
  const email = t.match(RE_EMAIL)
  if (email) return { motivo: 'EMAIL', trecho: email[0] }
  const whats = t.match(RE_WHATSAPP_PALAVRA)
  if (whats) return { motivo: 'WHATSAPP', trecho: whats[0] }
  const link = t.match(RE_LINK)
  if (link) return { motivo: 'LINK', trecho: link[0] }
  const rede = t.match(RE_REDE_SOCIAL)
  if (rede) return { motivo: 'REDE_SOCIAL', trecho: rede[0] }
  // Telefone por último: é o padrão com mais chance de dar falso positivo (CEP, preço, protocolo).
  const semCep = t.replace(/\b\d{5}-?\d{3}\b/g, '') // CEP (99999-999) não conta como telefone
  const semPreco = semCep.replace(/R\$\s?[\d.,]+/gi, '') // preço não conta
  const tel = semPreco.match(RE_TELEFONE)
  if (tel && tel[0].replace(/\D/g, '').length >= 10) return { motivo: 'TELEFONE', trecho: tel[0] }
  return null
}

export function textoLimpo(texto: string): boolean {
  return problemaNoTexto(texto) === null
}

const MENSAGENS: Record<ProblemaTexto['motivo'], string> = {
  TELEFONE: 'Não é permitido colocar telefone neste texto.',
  EMAIL: 'Não é permitido colocar e-mail neste texto.',
  WHATSAPP: 'Não é permitido combinar contato por WhatsApp neste texto.',
  REDE_SOCIAL: 'Não é permitido colocar usuário de rede social neste texto.',
  LINK: 'Não é permitido colocar link neste texto.',
}

/** Lança erro com mensagem pronta para mostrar ao usuário, se o texto tiver algum problema. */
export function assertTextoLimpo(texto: string): void {
  const problema = problemaNoTexto(texto)
  if (problema) throw new Error(MENSAGENS[problema.motivo])
}
