/* Presença do site: botões de contato espalhados, redes sociais, foto do CEO e ilustrações de pessoas.
   Redes: preencha SOCIAL com o endereço de cada perfil quando as contas existirem; ícones sem endereço ficam ocultos. */
(function () {
  var SOCIAL = {
    Instagram: '', Facebook: '', TikTok: '', YouTube: '', 'Google Meu Negócio': ''
  };
  var ICON = {
    Instagram: '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.3" fill="currentColor"/>',
    Facebook: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v7h4v-7h3l1-4h-4V8.5c0-.3.2-.5.5-.5z" fill="currentColor"/>',
    TikTok: '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.3 2.3 1.8 4 4 4.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    YouTube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',
    'Google Meu Negócio': '<path d="M4 9l1.5-5h13L20 9v1a3 3 0 0 1-5.3 1.9A3 3 0 0 1 12 13a3 3 0 0 1-2.7-1.1A3 3 0 0 1 4 10zM5 13v7h14v-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'
  };
  var css = '.pres-soc{display:flex;gap:10px;margin:10px 0}.pres-soc a{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:#ffffff1f;color:#fff}.pres-soc a:hover{background:#ffffff40}.pres-soc svg{width:20px;height:20px}' +
    '.pres-fale{margin:14px 0 0;display:flex;gap:10px;flex-wrap:wrap}.pres-fig{margin:18px auto;max-width:640px}.pres-fig img{width:100%;height:auto;border-radius:22px;display:block}.pres-fig figcaption{font-size:.8rem;color:#667;text-align:center;margin-top:4px}' +
    '.ceo-foto{width:96px;height:96px;border-radius:50%;object-fit:cover;display:block;margin-bottom:8px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function ready(fn) { document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn(); }
  ready(function () {
    /* 1. botão "Fale com a gente" em cada seção (abre o atendimento instantâneo) */
    document.querySelectorAll('section').forEach(function (s) {
      if (s.id === 'contato' || s.querySelector('.pres-fale') || s.classList.contains('hero') || s.id === 'produtos') return;
      var w = s.querySelector('.w'); if (!w) return;
      var d = document.createElement('div'); d.className = 'pres-fale';
      d.innerHTML = '<a class="btn sm" href="#atendimento" data-atendimento="1">Fale com a gente agora</a><a class="btn sm sec" href="#contato">Pedir contato</a>';
      w.appendChild(d);
    });
    if (!document.querySelector('.cta-fixo')) { var cf = document.createElement('div'); cf.className = 'cta-fixo'; cf.innerHTML = '<a class="btn sm" href="#produtos">Ver preços</a><a class="btn sm sec" href="#atendimento" data-atendimento="1">Falar agora</a>'; document.body.appendChild(cf); }
    /* 2. redes sociais no rodapé */
    var f = document.querySelector('footer .w > div:nth-child(2)');
    if (f) {
      var lista = Object.keys(SOCIAL).filter(function (k) { return SOCIAL[k]; });
      if (lista.length) {
        var r = document.createElement('div'); r.className = 'pres-soc';
        r.innerHTML = lista.map(function (k) { return '<a href="' + SOCIAL[k] + '" target="_blank" rel="noopener" aria-label="' + k + '"><svg viewBox="0 0 24 24">' + ICON[k] + '</svg></a>'; }).join('');
        f.appendChild(r);
      }
    }
    var pg = document.querySelector('footer .w > div:nth-child(3)');
    if (pg && !pg.querySelector('[hreflang]')) pg.insertAdjacentHTML('beforeend', '<br><span><a href="/en/" hreflang="en">US</a> · <a href="/fr/" hreflang="fr">Français</a> · <a href="/it/" hreflang="it">Italiano</a> · <a href="/es/" hreflang="es">Español</a></span>');
    /* 3. foto do CEO: se existir assets/ceo-robson.jpg ela substitui as iniciais */
    var ic = document.querySelector('#ceo .card .ic');
    if (ic) { var im = new Image(); im.onload = function () { im.className = 'ceo-foto'; im.alt = 'Prof. Me. Robson Oliveira'; ic.replaceWith(im); }; im.src = '/assets/ceo-robson.jpg'; }
    /* 4. ilustrações de pessoas nas seções */
    [['como', 'pessoas-equipe.svg', 'Equipe WMundi atendendo você'], ['erp', 'pessoas-sucesso.svg', 'Empresas bem-sucedidas com a WMundi'], ['contato', 'pessoas-clientes.svg', 'Clientes satisfeitos']].forEach(function (x) {
      var s = document.getElementById(x[0]); if (!s) return; var w = s.querySelector('.w'); if (!w || w.querySelector('.pres-fig')) return;
      var fg = document.createElement('figure'); fg.className = 'pres-fig'; fg.innerHTML = '<img src="/assets/' + x[1] + '" alt="' + x[2] + '" loading="lazy" width="640" height="260">';
      w.appendChild(fg);
    });
  });
})();
