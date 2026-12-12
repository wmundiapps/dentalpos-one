// Rodada do funil das especializações: chamada por agendador (slot m = 12h BRT, t = 19h BRT).
import { pos, funil, enviar, sairUrl } from './_pos-lib.js'
import { POS_EMAILS, render, fim6, hojeBR, FIM_CANDIDATO } from './_pos-emails.js'

function diasEntre(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000) }

export default async function handler(req, res) {
  const q = req.query || {}
  if (!process.env.LEAD_TOKEN || req.headers['x-lead-token'] !== process.env.LEAD_TOKEN) return res.status(403).json({ erro: 'não autorizado' })

  // pré-visualização: /api/pos-funil?previa=a01&curso=Prótese
  if (q.previa) {
    const e = POS_EMAILS.find(function (x) { return x.chave === q.previa })
    if (!e) return res.status(404).json({ erro: 'e-mail não existe' })
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    return res.status(200).send('<h3 style="font-family:system-ui">Assunto: ' + e.assunto + '</h3>' +
      render(e, { nome: 'Maria', curso: q.curso || 'Implantodontia', fim6: '12/06/2027', pix: e.chave === 'c00' ? { payload: '00020126...EXEMPLO', vence: '13/12/2026' } : null, sairUrl: '#' }))
  }

  const slot = q.slot
  if (['m', 't'].indexOf(slot) < 0) return res.status(400).json({ erro: 'slot' })
  const hoje = hojeBR()
  const resumo = []
  const { lista } = await pos({ acao: 'pendentes' })
  for (const p of lista) {
    const grupo = p.status === 'pago' ? 'aluno' : 'cand'
    if (grupo === 'cand' && hoje >= FIM_CANDIDATO) continue
    const aptos = POS_EMAILS.filter(function (e) {
      if (e.grupo !== grupo || e.imediato || e.slot !== slot) return false
      if (p.enviados.indexOf(e.chave) >= 0) return false
      if (e.data) { const atraso = diasEntre(e.data, hoje); return atraso >= 0 && atraso <= 3 && diasEntre(p.base.slice(0, 10), e.data) >= 1 }
      return e.dia <= p.dia
    }).sort(function (a, b) { return (a.dia || 9999) - (b.dia || 9999) })
    const e = aptos[0]
    if (!e) continue
    // não manda instrução muito atrasada de dia fixo
    try {
      await enviar(p.email, e.assunto.replace(/\{curso\}/g, p.curso).replace(/\{fim6\}/g, fim6(p.base)),
        render(e, { nome: p.nome, curso: p.curso, fim6: p.status === 'pago' ? fim6(p.base) : '', sairUrl: sairUrl(p.email) }), { sair: sairUrl(p.email) })
      await funil({ acao: 'marcar', clinic_id: 'pos:' + p.id, email: p.email, chave: e.chave })
      resumo.push(p.email + ' <- ' + e.chave)
    } catch (err) {
      console.error('falha pos-funil', p.email, e.chave, err)
      resumo.push(p.email + ' FALHOU ' + e.chave)
    }
  }
  return res.status(200).json({ ok: true, slot: slot, enviados: resumo })
}
