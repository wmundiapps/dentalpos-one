/* Atendimento instantâneo WMundi<sup>®</sup> — chat do site (sem logotipo de WhatsApp).
   Conversa guiada e persuasiva: responde, apresenta benefício e valor, termina sempre com uma pergunta,
   e quando o interesse aparece oferece o orçamento sem compromisso.
   IA: se window.WM_IA_ENDPOINT estiver definido (função/serviço seu, com a chave guardada no servidor), cada mensagem é enviada para lá
   ({mensagens:[{role,content}]} -> {resposta}); sem ele, usa as respostas guiadas abaixo. Nenhuma chave fica neste arquivo. */
(function () {
  if (window.__wmAtend) return; window.__wmAtend = true;
  var CAT = window.WM_CAT || {};
  var FORM_URL = 'https://wmundi-novo.netlify.app/';
  var WA = '554499466451';
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  var CHAVES = { 'Completodonto': 'clinica dentista odonto consultorio dental', 'Pague e Retire': 'acougue carne fila caixa qr retirar',
    'SoloBar': 'bar restaurante pizzaria comanda cardapio', 'WMundiFit': 'academia treino estudio fitness', 'ContabilPro': 'contabil contador contabilidade',
    'Studio BeautyBarber': 'salao barbearia beleza cabelo', 'Gerenciador de Hotelaria': 'hotel pousada hospedagem reserva', 'REVAH': 'whatsapp mensagens crm conversas',
    'Gerenciador de RH': 'rh funcionarios colaboradores folha ferias', 'Ponto por Reconhecimento Facial': 'ponto jornada facial horas', 'EduMaster Pro': 'escola faculdade ensino curso',
    'Precificação': 'preco precificar custo imposto margem', 'Lavacar Smartwash': 'lava car lavagem automotivo', 'MeuEmprego': 'vaga emprego carreira curriculo',
    'Controle de estoque': 'estoque entrada saida produto', 'Agentes de IA': 'agente ia atendimento robo chatbot', 'SpaceHour': 'sala locacao espaco hora' };
  function achar(t) {
    t = norm(t); var best = null, sc = 0;
    Object.keys(CHAVES).forEach(function (n) { var s = 0; CHAVES[n].split(' ').forEach(function (k) { if (k.length > 3 && t.indexOf(k) >= 0) s++; }); if (norm(n).split(' ')[0].length > 3 && t.indexOf(norm(n).split(' ')[0]) >= 0) s += 2; if (s > sc) { sc = s; best = n; } });
    return best;
  }
  var est = { passo: 0, produto: null, interesse: 0, historia: [], oferecido: false, coletando: null, dados: {} };

  var css = '.wma-b{position:fixed;right:16px;bottom:16px;z-index:2147483000;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '.wma-f{display:flex;align-items:center;gap:8px;border:0;background:#2f5bff;color:#fff;border-radius:999px;padding:0 18px 0 8px;height:56px;font-weight:700;font-size:15px;cursor:pointer;box-shadow:0 10px 28px rgba(11,27,63,.3)}' +
    '.wma-f i{width:40px;height:40px;border-radius:50%;background:#fff;display:grid;place-items:center}' +
    '.wma-p{position:absolute;right:0;bottom:68px;width:min(380px,calc(100vw - 32px));height:min(560px,calc(100vh - 110px));background:#fff;color:#0e1a38;border-radius:18px;box-shadow:0 20px 60px rgba(11,27,63,.35);display:flex;flex-direction:column;overflow:hidden}' +
    '.wma-p[hidden]{display:none}.wma-t{background:#0b1b3f;color:#fff;padding:14px 16px;display:flex;justify-content:space-between;align-items:center}.wma-t small{display:block;color:#c3cdee;font-size:12px}' +
    '.wma-t button{background:none;border:0;color:#fff;font-size:26px;cursor:pointer}.wma-m{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:#f5f7fc}' +
    '.wma-m div{max-width:86%;padding:9px 12px;border-radius:14px;font-size:14px;line-height:1.4}.wma-m .b{background:#fff;border:1px solid #d8e0f3;align-self:flex-start}.wma-m .u{background:#2f5bff;color:#fff;align-self:flex-end}' +
    '.wma-q{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px;background:#f5f7fc}.wma-q button{border:1.5px solid #2f5bff;background:#fff;color:#2f5bff;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700;cursor:pointer}' +
    '.wma-i{display:flex;gap:6px;padding:10px;border-top:1px solid #d8e0f3}.wma-i input{flex:1;border:1px solid #cfd6e6;border-radius:10px;padding:10px;font:inherit;font-size:14px}.wma-i button{border:0;background:#2f5bff;color:#fff;border-radius:10px;padding:0 14px;font-weight:700;cursor:pointer}' +
    '.wma-n{font-size:11px;color:#667;padding:0 12px 8px;background:#fff}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var box = document.createElement('div'); box.className = 'wma-b';
  box.innerHTML = '<div class="wma-p" hidden role="dialog" aria-label="Atendimento instantâneo"><div class="wma-t"><div><b>Atendimento instantâneo</b><small>WMundi<sup>®</sup> · resposta na hora</small></div><button type="button" aria-label="Fechar">×</button></div><div class="wma-m" aria-live="polite"></div><div class="wma-q"></div><div class="wma-i"><input type="text" placeholder="Escreva aqui" aria-label="Mensagem"><button type="button">Enviar</button></div><div class="wma-n">Conversa automática. Nada é contratado por aqui; o orçamento é sem compromisso.</div></div>' +
    '<button type="button" class="wma-f" aria-expanded="false"><i><svg width="24" height="24" viewBox="0 0 24 24" fill="#2f5bff"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/></svg></i><span>Atendimento instantâneo</span></button>';
  document.body.appendChild(box);
  var P = box.querySelector('.wma-p'), M = box.querySelector('.wma-m'), Q = box.querySelector('.wma-q'), I = box.querySelector('input'), F = box.querySelector('.wma-f');

  function dizer(t, c) { var d = document.createElement('div'); d.className = c; d.textContent = t; M.appendChild(d); M.scrollTop = M.scrollHeight; }
  function bot(t) { est.historia.push({ role: 'assistant', content: t }); dizer(t, 'b'); }
  function opcoes(l) { Q.innerHTML = ''; l.forEach(function (o) { var b = document.createElement('button'); b.type = 'button'; b.textContent = o; b.onclick = function () { entrada(o); }; Q.appendChild(b); }); }
  function preco(n) { var d = CAT[n]; return d ? (d.tipo === 'consulta' ? 'sob medida, com orçamento sem compromisso' : d.resumo + ', ' + d.impl) : ''; }

  function abrir() { P.hidden = false; F.setAttribute('aria-expanded', 'true'); if (!est.passo) { est.passo = 1; bot('Olá! Sou o atendimento instantâneo da WMundi<sup>®</sup>. Para eu indicar a solução certa: qual é o seu tipo de negócio?'); opcoes(['Clínica odontológica', 'Bar ou restaurante', 'Comércio ou açougue', 'Quero criar um sistema', 'Outro']); } I.focus(); }
  F.onclick = function () { P.hidden ? abrir() : (P.hidden = true, F.setAttribute('aria-expanded', 'false')); };
  box.querySelector('.wma-t button').onclick = function () { P.hidden = true; F.setAttribute('aria-expanded', 'false'); };
  box.querySelector('.wma-i button').onclick = function () { var v = I.value.trim(); if (v) { I.value = ''; entrada(v); } };
  I.addEventListener('keydown', function (e) { if (e.key === 'Enter') box.querySelector('.wma-i button').click(); });
  window.addEventListener('hashchange', function () { if (location.hash === '#atendimento') abrir(); });
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-atendimento]'); if (a) { e.preventDefault(); abrir(); } });

  function enviarOrcamento() {
    var d = est.dados, corpo = new URLSearchParams({ 'form-name': 'orcamento-chat', nome: d.nome || '', contato: d.contato || '', produto: est.produto || '', conversa: est.historia.slice(-12).map(function (h) { return h.role + ': ' + h.content; }).join(' | '), consentimento: 'sim', 'bot-field': '' }).toString();
    fetch(FORM_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: corpo }).catch(function () { });
  }
  function entrada(t) {
    dizer(t, 'u'); est.historia.push({ role: 'user', content: t }); Q.innerHTML = '';
    if (est.coletando === 'nome') { est.dados.nome = t; est.coletando = 'contato'; return bot('Obrigado, ' + t.split(' ')[0] + '! Qual o melhor WhatsApp ou e-mail para enviar o orçamento?'); }
    if (est.coletando === 'contato') { est.dados.contato = t; est.coletando = null; enviarOrcamento(); bot('Pronto! Recebemos o seu pedido e a equipe da WMundi<sup>®</sup> envia o orçamento sem compromisso. Quer já conversar com uma pessoa agora?'); return opcoes(['Falar com uma pessoa', 'Ver o portfólio']); }
    if (t === 'Falar com uma pessoa') { window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent('Olá! Vim pelo atendimento instantâneo do site wmundi.com.'), '_blank', 'noopener'); return bot('Abri a conversa com a nossa equipe. Posso ajudar em mais alguma coisa por aqui?'); }
    if (t === 'Ver o portfólio') { location.href = '/#produtos'; return; }
    if (/^(sim|quero|pode|claro|ok|por favor)/i.test(norm(t)) && est.oferecido) { est.coletando = 'nome'; return bot('Perfeito! Para quem eu faço o orçamento? Pode me dizer o seu nome?'); }
    if (/^(nao|agora nao|depois)/.test(norm(t)) && est.oferecido) { est.oferecido = false; return bot('Sem problema, sem pressa. O que ainda ficou como dúvida para você: preço, prazo ou como funciona?'), opcoes(['Preço', 'Prazo', 'Como funciona']); }
    if (window.WM_IA_ENDPOINT) { return fetch(window.WM_IA_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mensagens: est.historia }) }).then(function (r) { return r.json(); }).then(function (j) { bot(j.resposta); }).catch(function () { guiado(t); }); }
    guiado(t);
  }
  function guiado(t) {
    var n = norm(t), prod = achar(t);
    if (/clinica|odonto|dentista/.test(n)) prod = 'Completodonto'; else if (/bar|restaurante|pizz/.test(n)) prod = 'SoloBar'; else if (/acougue|comercio/.test(n)) prod = 'Pague e Retire'; else if (/criar um sistema|sob medida|meu sistema/.test(n)) { est.produto = 'Sistema sob medida'; est.interesse++; bot('Ótimo! Dá para começar pela descrição do que você precisa e ver uma demonstração simulada na hora. Em uma frase: o que o seu sistema precisa fazer?'); return; }
    if (/preco|quanto|valor|custa/.test(n)) {
      est.interesse++; var alvo = est.produto || prod;
      if (alvo && CAT[alvo]) { bot(alvo + ': ' + preco(alvo) + '. Faz sentido para o tamanho do seu negócio?'); return opcoes(['Faz sentido', 'Como funciona?']); }
      return bot('Os valores variam por solução, a partir de R$ 47 por mês. Qual é o seu tipo de negócio, para eu indicar o valor certo?');
    }
    if (/prazo|quando|demora/.test(n)) { est.interesse++; bot('A maioria das soluções começa a funcionar no mesmo dia da contratação, e a implantação guiada leva poucos dias. Você precisa começar com urgência?'); return opcoes(['Sim, urgente', 'Posso esperar']); }
    if (/como funciona|funciona/.test(n)) { var d = CAT[est.produto || prod]; est.interesse++; if (d) { bot(d.promessa + ' ' + d.bens.slice(0, 2).join('; ') + '. Quer ver uma demonstração simulada antes?'); return opcoes(['Ver demonstração', 'Quanto custa?']); } }
    if (t === 'Ver demonstração') { var s = (est.produto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); location.hash = '#demo-' + (s || 'completodonto'); P.hidden = true; return; }
    if (/faz sentido|sim, urgente|posso esperar|interess|quero/.test(n)) est.interesse += 2;
    if (prod && CAT[prod]) { est.produto = prod; est.interesse++; var dd = CAT[prod]; bot(dd.promessa + ' Valor: ' + preco(prod) + '. Isso resolve o que você precisa hoje?'); return opcoes(['Sim, resolve', 'Como funciona?', 'Quanto custa?']); }
    if (est.interesse >= 2 && !est.oferecido) { est.oferecido = true; bot('Pelo que você me contou, ' + (est.produto ? 'a solução ' + est.produto : 'nossa solução') + ' atende bem. Quer que eu envie um orçamento sem compromisso?'); return opcoes(['Sim, quero', 'Agora não']); }
    est.interesse++; bot('Entendi. Para eu acertar a indicação: qual é a maior dor hoje no seu negócio, tempo perdido, falta de controle ou poucos clientes?'); opcoes(['Tempo perdido', 'Falta de controle', 'Poucos clientes']);
  }
  /* depois de 2 trocas com interesse, ofereça o orçamento */
  var orig = entrada; entrada = function (t) { orig(t); if (est.interesse >= 3 && !est.oferecido && !est.coletando && !/^Sim, quero$/.test(t)) { est.oferecido = true; setTimeout(function () { bot('Quer que eu envie um orçamento sem compromisso para ' + (est.produto || 'a solução ideal') + '?'); opcoes(['Sim, quero', 'Agora não']); }, 600); } };
})();
