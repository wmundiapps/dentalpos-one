/* Visual futurista: palco do hero com painel flutuante (dados fictícios), faixa de números animada e brilho do cursor. */
(function () {
  var reduz = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function pronto(fn) { document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn(); }
  pronto(function () {
    var hero = document.querySelector('.hero .w');
    if (hero && !hero.querySelector('.palco')) {
      var col = hero.children[1];
      var p = document.createElement('div'); p.className = 'palco'; p.setAttribute('aria-hidden', 'true');
      p.innerHTML =
        '<div class="vidro janela"><div class="pontos"><i></i><i></i><i></i></div><div class="titulo"><span>Painel WMundi · exemplo</span><b>● ao vivo</b></div>' +
        '<div class="kpis"><div><b data-n="128">0</b><span>clientes hoje</span></div><div><b data-n="94" data-s="%">0</b><span>agenda cheia</span></div><div><b data-n="31" data-p="R$ " data-s="k">0</b><span>receita no mês</span></div></div>' +
        '<svg class="graf" viewBox="0 0 300 96" preserveAspectRatio="none"><defs><linearGradient id="gf" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#22d3ee" stop-opacity=".5"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></linearGradient><linearGradient id="gl" x1="0" x2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs>' +
        '<path d="M0 80 C30 70 50 76 80 56 S130 62 160 40 S220 46 250 22 L300 10 L300 96 L0 96Z" fill="url(#gf)"/><path d="M0 80 C30 70 50 76 80 56 S130 62 160 40 S220 46 250 22 L300 10" fill="none" stroke="url(#gl)" stroke-width="3" stroke-linecap="round"/></svg></div>' +
        '<div class="vidro celular"><div class="t">Atendimento IA</div><div class="m">Vocês atendem sábado?</div><div class="m ia">Sim! Tenho 9h30 e 10h30. Reservo para você?</div><div class="m">9h30, por favor</div><div class="m ia">Confirmado ✓ Lembro você amanhã.</div></div>' +
        '<div class="vidro ia"><i>IA</i><div><b>Agente de IA ativo</b><br><small style="color:#a3b0dc">respondendo 24 horas por dia</small></div></div>';
      col.innerHTML = ''; col.appendChild(p);
      if (!reduz) {
        p.querySelectorAll('[data-n]').forEach(function (e) {
          var alvo = +e.getAttribute('data-n'), pre = e.getAttribute('data-p') || '', suf = e.getAttribute('data-s') || '', t0 = performance.now();
          (function passo(t) { var k = Math.min(1, (t - t0) / 1600); e.textContent = pre + Math.round(alvo * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1) requestAnimationFrame(passo); })(t0);
        });
      } else { p.querySelectorAll('[data-n]').forEach(function (e) { e.textContent = (e.getAttribute('data-p') || '') + e.getAttribute('data-n') + (e.getAttribute('data-s') || ''); }); }
    }
    var hs = document.querySelector('.hero');
    if (hs && !document.querySelector('.numeros')) {
      var n = document.createElement('section'); n.className = 'numeros';
      var total = Object.keys(window.WM_CAT || {}).length || 38;
      n.innerHTML = '<div class="w"><div><b>' + total + '</b><span>soluções no portfólio</span></div><div><b>24h</b><span>agentes de IA atendendo</span></div><div><b>iOS + Android</b><span>apps na App Store e Google Play</span></div><div><b>20 min</b><span>de demonstração simulada, grátis</span></div></div>';
      hs.insertAdjacentElement('afterend', n);
    }
    /* ícone próprio do CashbackSmart no portfólio (criado pelo Robson) */
    document.querySelectorAll('.pc[data-nome="Cashbacksmart"] .ic').forEach(function (ic) {
      var im = new Image(); im.src = '/assets/produtos/cashbacksmart.png'; im.alt = 'Ícone CashbackSmart'; im.className = 'plogo'; im.width = 44; im.height = 44; im.style.cssText = 'width:44px;height:44px;border-radius:12px'; ic.replaceWith(im);
    });
    /* revela as seções ao rolar */
    if (!reduz && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('vis'); io.unobserve(x.target); } }); }, { threshold: .08 });
      document.querySelectorAll('section .head, .card, .fc, .passos li').forEach(function (e) { e.classList.add('rev'); io.observe(e); });
    }
  });
})();
