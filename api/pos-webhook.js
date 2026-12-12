// Webhook do Asaas: PIX pago -> inscrição confirmada, e-mail de boas-vindas e aviso para a equipe.
// Configure no Asaas: URL https://one.dentalpos.com.br/api/pos-webhook, token = ASAAS_WEBHOOK_TOKEN, eventos de cobrança.
import { pos, funil, enviar, sairUrl, equipe } from './_pos-lib.js'
import { POS_EMAILS, render, fim6 } from './_pos-emails.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const tk = req.headers['asaas-access-token']
  if (!process.env.ASAAS_WEBHOOK_TOKEN || tk !== process.env.ASAAS_WEBHOOK_TOKEN) return res.status(401).json({ erro: 'não autorizado' })
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
  const ev = b.event
  const pg = b.payment || {}
  if (['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED'].indexOf(ev) < 0 || !pg.id) return res.status(200).json({ ok: true, ignorado: true })
  try {
    const r = await pos({ acao: 'pago', payment_id: pg.id })
    if (!r.encontrada || r.ja_estava) return res.status(200).json({ ok: true })
    const i = r.inscricao
    const e = POS_EMAILS.find(function (x) { return x.chave === 'a00' })
    try {
      await enviar(i.email, e.assunto.replace('{curso}', i.curso),
        render(e, { nome: String(i.nome).split(' ')[0], curso: i.curso, fim6: fim6(i.paid_at), sairUrl: sairUrl(i.email) }), { sair: sairUrl(i.email) })
      await funil({ acao: 'marcar', clinic_id: 'pos:' + i.id, email: i.email, chave: 'a00' })
    } catch (er) { console.error('a00', er) }
    try {
      await enviar(equipe(), 'Matrícula paga: ' + i.nome + ' (' + i.curso + ')',
        '<p><b>' + i.nome + '</b> pagou a 1ª parcela (R$ 500,00).</p><p>Curso: ' + i.curso + '<br>CPF: ' + i.cpf + '<br>CRO: ' + i.cro + '<br>E-mail: ' + i.email + '<br>Telefone: ' + i.telefone +
        '<br>Endereço: ' + [i.endereco, i.numero, i.complemento, i.cidade, i.uf, i.cep].filter(Boolean).join(', ') + '</p><p>Emitir a nota fiscal com estes dados.</p>')
    } catch (er) { console.error('aviso equipe', er) }
    return res.status(200).json({ ok: true })
  } catch (er) {
    console.error('webhook', er)
    return res.status(500).json({ erro: 'falha' })
  }
}
