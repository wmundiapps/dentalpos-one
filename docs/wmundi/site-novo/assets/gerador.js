/* "Descrever o meu sistema": gera uma demonstração única e SIMULADA a partir do texto do visitante.
   Nada é enviado, salvo ou coletado nesta tela (os pedidos reais seguem pelo formulário de proposta). Duração: 20 minutos na tela. */
(function () {
  var box = document.getElementById('gerador'); if (!box) return;
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function seed(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return function () { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; }; }
  var NOMES = ['Ana Souza', 'Bruno Lima', 'Carla Dias', 'Diego Rocha', 'Elisa Prado', 'Fábio Nunes', 'Gabi Torres', 'Hugo Alves'];
  var MODS = [
    { k: 'agenda agend consulta horario marcar reserva', n: 'Agenda', add: 'Novo agendamento', ok: 'Confirmar', r: ['Hoje 09:00', 'Hoje 10:30', 'Amanhã 14:00', 'Amanhã 16:00'] },
    { k: 'cliente paciente aluno contato crm cadastro', n: 'Clientes', add: 'Novo cliente', ok: 'Ver ficha', r: ['Cliente desde 2024', 'Retorno em 30 dias', 'Aniversário na semana', 'Indicou 2 amigos'] },
    { k: 'estoque produto material insumo compra', n: 'Estoque', add: 'Nova entrada', ok: 'Dar baixa', r: ['12 unidades', '4 unidades (baixo)', '30 unidades', '8 unidades'] },
    { k: 'financeiro pagamento cobranca boleto pix caixa fatura receber', n: 'Financeiro', add: 'Novo lançamento', ok: 'Marcar pago', r: ['R$ 480,00 · vence hoje', 'R$ 1.250,00 · vence em 5 dias', 'R$ 90,00 · vencido', 'R$ 320,00 · pago'] },
    { k: 'venda pedido comanda orcamento proposta funil', n: 'Vendas', add: 'Novo pedido', ok: 'Fechar venda', r: ['Pedido #101 · R$ 240', 'Pedido #102 · R$ 85', 'Proposta enviada · R$ 3.900', 'Pedido #103 · R$ 610'] },
    { k: 'funcionario equipe colaborador ponto escala rh folha', n: 'Equipe', add: 'Novo colaborador', ok: 'Aprovar', r: ['Escala da semana', 'Férias em março', 'Banco de horas: +4h', 'Atestado anexado'] },
    { k: 'tarefa projeto servico ordem manutencao entrega', n: 'Serviços', add: 'Nova ordem', ok: 'Concluir', r: ['Ordem #21 · em andamento', 'Ordem #22 · aguardando peça', 'Ordem #23 · agendada', 'Ordem #24 · entregue'] },
    { k: 'mensagem whatsapp atendimento chat suporte', n: 'Mensagens', add: 'Nova conversa', ok: 'Responder', r: ['Dúvida sobre preço', 'Pedido de segunda via', 'Elogio recebido', 'Quer agendar'] },
  ];
  box.innerHTML = '<form class="ger-f"><label for="gerTxt" class="sr">Descreva o que o seu sistema precisa fazer</label>' +
    '<textarea id="gerTxt" rows="3" maxlength="600" placeholder="Ex.: Tenho uma oficina mecânica e quero controlar ordens de serviço, clientes, estoque de peças e o caixa."></textarea>' +
    '<button class="btn" type="submit">Gerar a minha demonstração</button></form><div class="ger-r" hidden></div>';
  var form = box.querySelector('form'), out = box.querySelector('.ger-r'), timer = null;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = box.querySelector('textarea').value.trim(); if (t.length < 8) { box.querySelector('textarea').focus(); return; }
    var n = norm(t), rnd = seed(n);
    var mods = MODS.filter(function (m) { return m.k.split(' ').some(function (w) { return w.length > 3 && n.indexOf(w) >= 0; }); });
    ['Clientes', 'Financeiro', 'Agenda'].forEach(function (d) { if (mods.length < 3) { var m = MODS.filter(function (x) { return x.n === d; })[0]; if (mods.indexOf(m) < 0) mods.push(m); } });
    var tit = (t.match(/(?:tenho|sou|minha|meu|trabalho com|atuo em)\s+(?:uma?\s+|a\s+|o\s+)?([a-zà-ú ]{3,28})/i) || [])[1];
    tit = tit ? tit.trim().replace(/\b\w/g, function (c) { return c.toUpperCase(); }) : 'Seu negócio';
    var estado = mods.map(function (m) { return m.r.map(function (x, i) { return { a: NOMES[Math.floor(rnd() * NOMES.length)], b: x, feito: false }; }); });
    var cur = 0, ate = Date.now() + 20 * 60 * 1000;
    function desenhar() {
      var m = mods[cur], rows = estado[cur];
      var feitos = estado.reduce(function (s, a) { return s + a.filter(function (r) { return r.feito; }).length; }, 0);
      out.innerHTML = '<div class="sim"><div class="tb"><i></i><i></i><i></i><b>SIMULAÇÃO · DADOS FICTÍCIOS</b></div>' +
        '<p style="margin:0 0 8px"><b>' + esc(tit) + '</b> · primeira versão gerada a partir da sua descrição</p>' +
        '<div class="tabs">' + mods.map(function (x, i) { return '<button type="button" data-i="' + i + '" aria-pressed="' + (i == cur) + '">' + x.n + '</button>'; }).join('') + '</div>' +
        '<div class="kp"><div><b>' + (rows.length) + '</b><span>' + m.n + ' hoje</span></div><div><b>' + feitos + '</b><span>ações feitas</span></div><div><b class="ger-t">20:00</b><span>tempo da demonstração</span></div></div>' +
        '<ul>' + rows.map(function (r, i) { return '<li' + (r.feito ? ' class="ok"' : '') + '><span>' + esc(r.a) + '<small>' + esc(r.b) + '</small></span><button type="button" data-ok="' + i + '"' + (r.feito ? ' disabled' : '') + '>' + (r.feito ? '✓ feito' : m.ok) + '</button></li>'; }).join('') + '</ul>' +
        '<button type="button" class="add" data-add="1">+ ' + m.add + '</button>' +
        '<div class="aviso">Tudo aqui é simulação: nada é enviado, gravado ou cobrado, e nenhum dado seu é coletado. A demonstração fica ativa por 20 minutos nesta tela.</div></div>' +
        '<div class="cta" style="margin-top:14px"><a class="btn quero" href="/produtos/#pedido">Quero este sistema de verdade</a> <a class="btn sec" href="#atendimento" data-atendimento="1">Falar com o atendimento</a></div>';
    }
    out.onclick = function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-i')) cur = +b.getAttribute('data-i');
      else if (b.hasAttribute('data-ok')) estado[cur][+b.getAttribute('data-ok')].feito = true;
      else if (b.hasAttribute('data-add')) estado[cur].unshift({ a: NOMES[Math.floor(rnd() * NOMES.length)], b: 'Item novo (simulado)', feito: false });
      desenhar();
    };
    out.hidden = false; desenhar();
    clearInterval(timer);
    timer = setInterval(function () {
      var s = Math.max(0, Math.round((ate - Date.now()) / 1000)), el = out.querySelector('.ger-t');
      if (el) el.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
      if (!s) { clearInterval(timer); out.innerHTML = '<p class="aviso" style="color:#0b1b3f">A demonstração terminou. Gere outra quando quiser ou peça a versão real.</p>'; }
    }, 1000);
  });
})();
