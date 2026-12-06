/* Preços aprovados + funil de venda nos cartões do portfólio.
   Roda antes de portfolio.js (ambos defer, nessa ordem). Fonte: assets/catalogo.js (gerado por docs/wmundi/catalogo/catalogo.py). */
(function () {
  var C = window.WM_CAT || {};
  var g = document.querySelector('.pgrid'); if (!g) return;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* Cartão novo: Gerenciador de Hotelaria */
  if (C['Gerenciador de Hotelaria'] && !g.querySelector('[data-nome="Gerenciador de Hotelaria"]')) {
    var a = document.createElement('article'); a.className = 'pc'; a.setAttribute('data-cat', 'neg'); a.setAttribute('data-nome', 'Gerenciador de Hotelaria');
    a.innerHTML = '<div class="row1"><div class="ic" style="background:#e08a00">GH</div><div><span class="cat">Comércio e serviços</span><h3>Gerenciador de Hotelaria</h3></div></div><p>' + esc(C['Gerenciador de Hotelaria'].promessa) + '</p><span class="price">Valor sob consulta</span><a class="btn sm" href="/produtos/#pedido" data-produto="Gerenciador de Hotelaria">Solicitar proposta</a>';
    g.appendChild(a);
  }

  var PROMO = (window.WM_PROMO && window.WM_PROMO.itens) || {};
  function brl(v) { return 'R$ ' + String(Math.round(v * 100) / 100).replace('.', ','); }

  g.querySelectorAll('.pc').forEach(function (c) {
    var nome = c.getAttribute('data-nome'); var d = C[nome]; if (!d) return;
    var preco = c.querySelector('.price'); if (!preco) return;
    if (d.tipo === 'consulta') {
      preco.innerHTML = '<b>Sob medida</b> · valor por projeto, sem compromisso';
      var cta = c.querySelector('a.btn[data-produto]'); if (cta) cta.textContent = 'Pedir orçamento sem compromisso';
      return;
    }
    var txt = '<b>' + esc(d.resumo) + '</b> · ' + esc(d.impl);
    if (PROMO[nome]) { txt += ' <span class="promo-tag">−10% esta semana: ' + esc(PROMO[nome]) + '</span>'; }
    preco.innerHTML = txt;
    if (d.nota) { var n = document.createElement('small'); n.className = 'nota-preco'; n.textContent = d.nota; preco.insertAdjacentElement('afterend', n); }
    var bens = document.createElement('ul'); bens.className = 'bens';
    bens.innerHTML = d.bens.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('');
    var p = c.querySelector('p'); if (p) { p.textContent = d.promessa; p.insertAdjacentElement('afterend', bens); }
    var old = c.querySelector('a.btn[data-produto]'); if (old) old.remove();
    var buy = document.createElement('a'); buy.className = 'btn sm quero'; buy.href = d.url; buy.target = '_self';
    buy.textContent = 'Quero esta solução'; buy.setAttribute('data-produto', nome);
    preco.parentNode.insertBefore(buy, (c.querySelector('.nota-preco') || preco).nextSibling);
  });
})();
