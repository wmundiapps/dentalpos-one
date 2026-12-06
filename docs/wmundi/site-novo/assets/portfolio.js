/* Portfólio em fila + simulações (dados fictícios; nada é enviado ou coletado) */
(function () {
  var g = document.querySelector('.pgrid'); if (!g) return; g.classList.add('fila');
  function seed(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return function () { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; }; }
  var NOMES = ['Ana Souza', 'Bruno Lima', 'Carla Dias', 'Diego Rocha', 'Elisa Prado', 'Fábio Neri', 'Gina Alves'];
  var ABAS = ['Painel', 'Registros', 'Relatório'];
  g.querySelectorAll('.pc').forEach(function (c) {
    var nome = c.getAttribute('data-nome') || 'Solução', r = seed(nome);
    var esq = document.createElement('div'); esq.className = 'pcl';
    while (c.firstChild) esq.appendChild(c.firstChild);
    var sim = document.createElement('div'); sim.className = 'sim'; sim.setAttribute('aria-label', 'Simulação de ' + nome + ' com dados fictícios');
    var tb = '<div class="tb"><i></i><i></i><i></i><b>SIMULAÇÃO · DADOS FICTÍCIOS</b></div>';
    var tabs = '<div class="tabs">' + ABAS.map(function (a, i) { return '<button type="button" data-i="' + i + '" aria-pressed="' + (i == 0) + '">' + a + '</button>'; }).join('') + '</div>';
    var body = document.createElement('div');
    function tela(i) {
      var k = [Math.round(20 + r() * 180), Math.round(5 + r() * 60), Math.round(60 + r() * 39)];
      var kp = '<div class="kp"><div><b>' + k[0] + '</b><span>' + (i == 0 ? 'atendimentos' : i == 1 ? 'registros' : 'itens') + '</span></div><div><b>' + k[1] + '</b><span>pendentes</span></div><div><b>' + k[2] + '%</b><span>meta</span></div></div>';
      var li = ''; for (var j = 0; j < 3; j++) { li += '<li><span>' + NOMES[Math.floor(r() * NOMES.length)] + '</span><span>R$ ' + (Math.round(r() * 900) + 100) + ',00</span></li>'; }
      body.innerHTML = kp + '<ul>' + li + '</ul><div class="aviso">Tela de exemplo de ' + nome + '. Nada é real, enviado ou salvo.</div>';
    }
    sim.innerHTML = tb + tabs; sim.appendChild(body); tela(0);
    sim.querySelectorAll('.tabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        sim.querySelectorAll('.tabs button').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true'); tela(+b.getAttribute('data-i'));
      });
    });
    c.appendChild(esq); c.appendChild(sim);
  });
})();
