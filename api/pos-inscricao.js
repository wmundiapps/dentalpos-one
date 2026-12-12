// Inscrição nas especializações: grava os dados, gera o PIX de R$ 500 (1ª parcela) no Asaas e avisa o candidato.
// POST { nome, cpf, cro, email, telefone, cep, endereco, numero, complemento, cidade, uf, curso, aceite }
// GET  ?id=... -> status do pagamento (a página consulta até confirmar)
import { pos, funil, asaas, asaasAtivo, enviar, sairUrl, equipe } from './_pos-lib.js'
import { POS_EMAILS, render } from './_pos-emails.js'

function amanha() {
  const d = new Date(Date.now() + 86400000)
  return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}
function brData(iso) { const p = String(iso).split('-'); return p[2] + '/' + p[1] + '/' + p[0] }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'GET') {
    const id = String((req.query || {}).id || '')
    if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(400).json({ erro: 'id' })
    try { const r = await pos({ acao: 'status', id: id }); return res.status(200).json({ status: r.status }) }
    catch (e) { return res.status(500).json({ erro: 'indisponível' }) }
  }
  if (req.method !== 'POST') return res.status(405).json({ erro: 'método' })
  if (!process.env.LEAD_TOKEN) return res.status(500).json({ erro: 'Configuração incompleta.' })

  const d = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
  let insc
  try {
    const r = await pos({ acao: 'criar', dados: d })
    insc = r.inscricao
  } catch (e) {
    return res.status(e.status && e.status < 500 ? e.status : 500).json({ erro: e.message || 'Não foi possível registrar agora.' })
  }

  // Sem chave do Asaas: a inscrição fica registrada e a equipe envia o PIX pelo WhatsApp.
  if (!asaasAtivo()) {
    try {
      await enviar(equipe(), 'Nova pré-inscrição Dental Pós: ' + insc.nome + ' (' + insc.curso + ')',
        '<p>Nova pré-inscrição sem cobrança automática (Asaas ainda não configurado).</p><p><b>' + insc.nome + '</b><br>Curso: ' + insc.curso + '<br>E-mail: ' + insc.email + '<br>Telefone: ' + insc.telefone + '<br>CPF: ' + insc.cpf + '<br>CRO: ' + (d.cro || '') + '</p><p>Envie o PIX de R$ 500,00 pelo WhatsApp.</p>')
    } catch (e) { console.error('aviso equipe', e) }
    return res.status(200).json({ ok: true, id: insc.id, semPix: true })
  }

  try {
    const cliente = await asaas('POST', '/customers', {
      name: insc.nome, cpfCnpj: insc.cpf, email: insc.email, mobilePhone: insc.telefone,
      postalCode: insc.cep || undefined, addressNumber: insc.numero || undefined, complement: insc.complemento || undefined,
      externalReference: insc.id, notificationDisabled: true
    })
    const vence = amanha()
    const cobranca = await asaas('POST', '/payments', {
      customer: cliente.id, billingType: 'PIX', value: 500, dueDate: vence,
      description: 'Inscrição e 1ª parcela - Especialização em ' + insc.curso + ' (Dental Pós 2027)',
      externalReference: insc.id
    })
    const qr = await asaas('GET', '/payments/' + cobranca.id + '/pixQrCode')
    await pos({ acao: 'pix', id: insc.id, customer_id: cliente.id, payment_id: cobranca.id, payload: qr.payload, imagem: qr.encodedImage, vence: brData(vence) })

    // e-mail imediato com o código PIX (c00)
    try {
      const e = POS_EMAILS.find(function (x) { return x.chave === 'c00' })
      await enviar(insc.email, e.assunto.replace('{curso}', insc.curso),
        render(e, { nome: String(insc.nome).split(' ')[0], curso: insc.curso, pix: { payload: qr.payload, vence: brData(vence) }, sairUrl: sairUrl(insc.email) }),
        { sair: sairUrl(insc.email) })
      await funil({ acao: 'marcar', clinic_id: 'pos:' + insc.id, email: insc.email, chave: 'c00' })
    } catch (e) { console.error('c00', e) }

    return res.status(200).json({ ok: true, id: insc.id, pix: { payload: qr.payload, imagem: qr.encodedImage, vence: brData(vence) }, valor: 500 })
  } catch (e) {
    console.error('asaas', e)
    return res.status(502).json({ erro: 'Não foi possível gerar o PIX agora (' + (e.message || 'erro') + '). Seus dados ficaram salvos; fale com a equipe no WhatsApp (44) 99946-6451.' })
  }
}
