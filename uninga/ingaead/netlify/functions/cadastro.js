// Recebe o cadastro da landing e envia e-mail ao polo pelo Brevo.
// Variáveis (configuradas no painel do Netlify, nunca no código):
//   BREVO_API_KEY      chave da API do Brevo
//   BREVO_SENDER       e-mail remetente já validado no Brevo
//   POLOS_EMAILS_JSON  {"Cidade":["email1","email2"], ...}
//   COPIA_PARA         (opcional) e-mail que recebe cópia de todos
//   BREVO_LIST_ID      (opcional) número da lista do Brevo para guardar os contatos
const limpa = v => String(v || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
const esc = v => v.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const resp = (code, body) => ({ statusCode: code, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return resp(405, { ok: false });
  let d;
  try { d = JSON.parse(event.body || '{}'); } catch (_) { return resp(400, { ok: false }); }
  if (d.site) return resp(200, { ok: true }); // campo escondido: robô
  const nome = limpa(d.nome), mail = limpa(d.mail), zap = limpa(d.zap), cidade = limpa(d.cidade), curso = limpa(d.curso);
  let polos = {};
  try { polos = JSON.parse(process.env.POLOS_EMAILS_JSON || '{}'); } catch (_) {}
  const para = polos[cidade];
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail) || !zap || !Array.isArray(para) || !para.length) return resp(400, { ok: false });
  const key = process.env.BREVO_API_KEY, sender = process.env.BREVO_SENDER;
  if (!key || !sender) return resp(500, { ok: false });
  const h = { 'api-key': key, 'Content-Type': 'application/json', accept: 'application/json' };
  const html = '<h3>Novo cadastro da landing dos polos (vestibular agendado EAD)</h3>' +
    '<p><b>Nome:</b> ' + esc(nome) + '<br><b>E-mail:</b> ' + esc(mail) + '<br><b>WhatsApp:</b> ' + esc(zap) +
    '<br><b>Cidade:</b> ' + esc(cidade) + '<br><b>Curso:</b> ' + esc(curso) + '</p>' +
    '<p>O candidato autorizou o contato por WhatsApp e e-mail. Retorne em até 1 hora. Se ele pedir para parar (SAIR), registre e não contate mais.</p>';
  const msg = { sender: { name: 'Cadastros dos polos', email: sender }, to: para.map(email => ({ email })),
    subject: 'Novo cadastro: ' + nome + ' - ' + curso, htmlContent: html, replyTo: { email: mail, name: nome } };
  if (process.env.COPIA_PARA) msg.cc = [{ email: process.env.COPIA_PARA }];
  const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: h, body: JSON.stringify(msg) });
  if (process.env.BREVO_LIST_ID) {
    try {
      await fetch('https://api.brevo.com/v3/contacts', { method: 'POST', headers: h, body: JSON.stringify({
        email: mail, updateEnabled: true, listIds: [Number(process.env.BREVO_LIST_ID)],
        attributes: { FIRSTNAME: nome, SMS: '+55' + zap.replace(/\D/g, '').replace(/^55/, '') } }) });
    } catch (_) {}
  }
  return resp(r.ok ? 200 : 502, { ok: r.ok });
};
