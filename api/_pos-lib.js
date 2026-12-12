// Utilidades das especializações Dental Pós: banco (função pos), e-mail (Resend) e Asaas.
// Variáveis no Vercel: LEAD_TOKEN, RESEND_API_KEY, POS_REMETENTE (ex.: "Dental Pós <endereço verificado no Resend>"),
// EQUIPE_EMAIL (quem recebe os avisos internos), ASAAS_API_KEY, ASAAS_WEBHOOK_TOKEN.
import { createHmac } from 'node:crypto'

export const POS_FN = 'https://lfeqfzvmasqnnmqvkjyg.supabase.co/functions/v1/pos'
export const FUNIL_FN = 'https://lfeqfzvmasqnnmqvkjyg.supabase.co/functions/v1/funil'
export const BASE = 'https://one.dentalpos.com.br'

export function assinatura(email) {
  return createHmac('sha256', process.env.LEAD_TOKEN || '').update(String(email).toLowerCase()).digest('hex').slice(0, 24)
}

async function chama(url, corpo) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-lead-token': process.env.LEAD_TOKEN },
    body: JSON.stringify(corpo)
  })
  const j = await r.json().catch(function () { return {} })
  if (!r.ok) { const e = new Error((j && j.erro) || ('erro ' + r.status)); e.status = r.status; throw e }
  return j
}
export function pos(corpo) { return chama(POS_FN, corpo) }
export function funil(corpo) { return chama(FUNIL_FN, corpo) }

export async function enviar(para, assunto, html, opcoes) {
  if (!process.env.RESEND_API_KEY) throw new Error('Resend não configurado')
  if (!process.env.POS_REMETENTE) throw new Error('POS_REMETENTE não configurado')
  if (!para) throw new Error('destinatário vazio')
  const cab = {}
  if (opcoes && opcoes.sair) cab['List-Unsubscribe'] = '<' + opcoes.sair + '>'
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.RESEND_API_KEY },
    body: JSON.stringify({ from: process.env.POS_REMETENTE, to: [para], subject: assunto, html: html, headers: cab })
  })
  if (!r.ok) throw new Error('Resend ' + r.status + ' ' + (await r.text()).slice(0, 200))
}

export function equipe() { return process.env.EQUIPE_EMAIL || '' }

export function sairUrl(email) {
  return BASE + '/api/funil?sair=' + encodeURIComponent(email) + '&sig=' + assinatura(email)
}

// ---- Asaas (conta da Dental Pós / Instituto Ravel). Chave em ASAAS_API_KEY (Vercel).
export function asaasAtivo() { return !!process.env.ASAAS_API_KEY }
export async function asaas(metodo, caminho, corpo) {
  const base = process.env.ASAAS_BASE || 'https://api.asaas.com/v3'
  const r = await fetch(base + caminho, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', access_token: process.env.ASAAS_API_KEY, 'User-Agent': 'DentalPos-Matricula' },
    body: corpo ? JSON.stringify(corpo) : undefined
  })
  const j = await r.json().catch(function () { return {} })
  if (!r.ok) {
    const msg = (j && j.errors && j.errors[0] && j.errors[0].description) || ('Asaas ' + r.status)
    const e = new Error(msg); e.status = r.status; throw e
  }
  return j
}
