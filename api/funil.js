// Funil de acompanhamento: chamado por agendador (Supabase pg_cron) e para pré-visualizar/descadastrar
// Exige no projeto dentalpos-landing: RESEND_API_KEY e LEAD_TOKEN
import { createHmac } from 'node:crypto'
import { EMAILS, render, LEGADO } from './_funil-emails.js'

const FUNIL_URL = 'https://lfeqfzvmasqnnmqvkjyg.supabase.co/functions/v1/funil'
const REMETENTE = 'CompletoDonto <contato@dentalpos.com.br>'
const BASE = 'https://one.dentalpos.com.br'

function assinatura(email) {
  return createHmac('sha256', process.env.LEAD_TOKEN || '').update(String(email).toLowerCase()).digest('hex').slice(0, 24)
}

async function funil(corpo) {
  const r = await fetch(FUNIL_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-lead-token': process.env.LEAD_TOKEN },
    body: JSON.stringify(corpo)
  })
  const j = await r.json().catch(function () { return {} })
  if (!r.ok) throw new Error('funil ' + r.status + ' ' + JSON.stringify(j))
  return j
}

async function enviar(para, assunto, html) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.RESEND_API_KEY },
    body: JSON.stringify({ from: REMETENTE, to: [para], reply_to: 'contato@dentalpos.com.br', subject: assunto, html: html,
      headers: { 'List-Unsubscribe': '<' + BASE + '/api/funil?sair=' + encodeURIComponent(para) + '&sig=' + assinatura(para) + '>' } })
  })
  if (!r.ok) throw new Error('Resend ' + r.status + ' ' + (await r.text()).slice(0, 200))
}

export default async function handler(req, res) {
  const q = req.query || {}

  // descadastro (link no rodapé do e-mail)
  if (q.sair) {
    if (assinatura(q.sair) !== q.sig) return res.status(400).send('Link inválido.')
    try { await funil({ acao: 'sair', email: q.sair }) } catch (e) { return res.status(500).send('Não foi possível agora. Responda ao e-mail pedindo para sair.') }
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    return res.status(200).send('<p style="font-family:system-ui;padding:30px">Pronto. Você não receberá mais os e-mails de acompanhamento do CompletoDonto.</p>')
  }

  if (req.headers['x-lead-token'] !== process.env.LEAD_TOKEN || !process.env.LEAD_TOKEN) return res.status(403).json({ erro: 'não autorizado' })

  // pré-visualização: /api/funil?previa=d02
  if (q.previa) {
    const e = EMAILS.find(function (x) { return x.chave === q.previa })
    if (!e) return res.status(404).json({ erro: 'e-mail não existe' })
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    return res.status(200).send('<h3 style="font-family:system-ui">Assunto: ' + e.assunto + '</h3>' + render(e, { nome: 'Maria', fim: '2027-01-10 12:00:00', sairUrl: '#' }))
  }

  // rodada de envio: slot h (boas-vindas), m (manhã), t (tarde)
  const slot = q.slot
  if (['h', 'm', 't'].indexOf(slot) < 0) return res.status(400).json({ erro: 'slot' })
  if (!process.env.RESEND_API_KEY) return res.status(500).json({ erro: 'Resend não configurado' })

  const { lista } = await funil({ acao: 'pendentes' })
  const resumo = []
  for (const c of lista) {
    // slot h: só o e-mail 1; slot m: manhã e recuperação; slot t: tarde
    const aptos = EMAILS.filter(function (e) {
      if (e.grupo === 'lead') return false
      if (c.enviados.indexOf(e.chave) >= 0 || e.dia > c.dia) return false
      if (slot === 'h') return e.chave === 'd01'
      if (slot === 'm') return e.slot === 'm' || e.slot === 'r'
      return e.slot === 't'
    }).sort(function (a, b) { return a.dia - b.dia })
    // no máximo 1 por rodada, e só recuperação depois do fim do teste
    const e = aptos[0]
    if (!e) continue
    if (e.slot !== 'r' && c.dia > 30 && e.dia <= 30) continue // não manda instrução atrasada depois do fim
    try {
      const ee = c.legado ? Object.assign({}, e, (LEGADO[e.chave] || {})) : e
      await enviar(c.email, ee.assunto, render(e, { legado: c.legado, nome: c.nome, fim: c.trial_ends_at, sairUrl: BASE + '/api/funil?sair=' + encodeURIComponent(c.email) + '&sig=' + assinatura(c.email) }))
      await funil({ acao: 'marcar', clinic_id: c.clinic_id, email: c.email, chave: e.chave })
      resumo.push(c.email + ' <- ' + e.chave)
    } catch (err) {
      console.error('falha funil', c.email, e.chave, err)
      resumo.push(c.email + ' FALHOU ' + e.chave)
    }
  }
  // leads que abriram a landing e ainda não criaram acesso no sistema (só rodada da manhã)
  if (slot === 'm') {
    const { leads } = await funil({ acao: 'leads' })
    for (const l of leads) {
      const e = EMAILS.filter(function (x) { return x.grupo === 'lead' && l.enviados.indexOf(x.chave) < 0 && x.dia <= l.dia }).sort(function (a, b) { return a.dia - b.dia })[0]
      if (!e) continue
      try {
        await enviar(l.email, e.assunto, render(e, { nome: l.nome, sairUrl: BASE + '/api/funil?sair=' + encodeURIComponent(l.email) + '&sig=' + assinatura(l.email) }))
        await funil({ acao: 'marcar', clinic_id: 'lead:' + l.email, email: l.email, chave: e.chave })
        resumo.push('lead ' + l.email + ' <- ' + e.chave)
      } catch (err) {
        console.error('falha funil lead', l.email, e.chave, err)
        resumo.push('lead ' + l.email + ' FALHOU ' + e.chave)
      }
    }
  }
  return res.status(200).json({ ok: true, slot: slot, enviados: resumo })
}
