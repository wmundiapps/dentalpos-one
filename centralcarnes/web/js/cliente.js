import { h, api, money, kg, hhmm, clear, toast, maskCpf, maskPhone, STATUS_LABEL } from './common.js';

const app = document.getElementById('app');
const S = { cfg: null, token: localStorage.getItem('cc_token'), me: null, cart: JSON.parse(localStorage.getItem('cc_cart') || '[]'), cat: null, order: null, timer: null, pendingP: new URLSearchParams(location.search).get('p') };
const saveCart = () => localStorage.setItem('cc_cart', JSON.stringify(S.cart));
const A = (path, opt = {}) => api(path, { ...opt, token: S.token });

function header(sub) {
  const st = S.cfg.status;
  return h('div', { class: 'top' }, h('img', { src: '/assets/logo.png', alt: 'Central Carnes' }),
    h('div', { class: 't' }, h('b', {}, S.cfg.store.storeName), h('span', {}, sub || (st.open ? `Aberta agora · fecha às ${st.closeTime}` : `Fechada agora · abre às ${st.openTime}`))));
}
const stop = () => { clearInterval(S.timer); S.timer = null; };
function mount(...nodes) { clear(app); app.append(...nodes); window.scrollTo(0, 0); }

// ---------- 1º acesso ----------
function viewRegister() {
  stop();
  const nome = h('input', { type: 'text', autocomplete: 'name', placeholder: 'Seu nome completo', required: true });
  const cpf = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: '000.000.000-00' });
  const tel = h('input', { type: 'tel', autocomplete: 'tel', placeholder: '(44) 99999-9999' });
  const ok = h('input', { type: 'checkbox', id: 'ok' });
  const err = h('div', { class: 'alert bad hide' });
  cpf.addEventListener('input', () => (cpf.value = maskCpf(cpf.value)));
  tel.addEventListener('input', () => (tel.value = maskPhone(tel.value)));
  const btn = h('button', { class: 'btn ouro block', type: 'submit' }, 'Começar');
  const form = h('form', { class: 'card', novalidate: true }, h('h2', {}, 'Primeiro acesso'),
    h('p', { class: 'muted small' }, 'Só uma vez. Assim identificamos seu pedido e avisamos no WhatsApp quando sua senha sair.'),
    h('label', { for: 'n' }, 'Nome completo'), nome, h('label', {}, 'CPF'), cpf, h('label', {}, 'WhatsApp com DDD'), tel,
    h('label', { class: 'row', style: 'font-weight:400;align-items:flex-start;margin-top:14px' }, ok,
      h('span', { class: 'small' }, `Autorizo a ${S.cfg.store.storeName} a usar meu nome, CPF e WhatsApp para identificar meus pedidos, confirmar pagamentos e avisar quando estiverem prontos. Não usaremos para outra finalidade.`)),
    err, btn);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); err.classList.add('hide'); btn.disabled = true;
    try {
      const r = await api('/api/register', { method: 'POST', body: { name: nome.value, cpf: cpf.value, phone: tel.value, consent: ok.checked } });
      S.token = r.token; S.me = r.customer; localStorage.setItem('cc_token', r.token); viewMenu();
    } catch (x) { err.textContent = x.message; err.classList.remove('hide'); btn.disabled = false; }
  });
  mount(header(), h('div', { class: 'wrap' }, h('div', { class: 'card center' }, h('h1', {}, S.cfg.store.tagline), h('p', {}, S.cfg.store.welcome)), form));
}

// ---------- cardápio ----------
const cartTotal = () => S.cart.reduce((a, l) => { const p = S.cfg.products.find((x) => x.id === l.productId); return p && p.kind === 'unit' ? a + p.price * l.qty : a; }, 0);
const hasPeso = () => S.cart.some((l) => S.cfg.products.find((x) => x.id === l.productId)?.kind === 'peso');
const inCart = (id) => S.cart.find((l) => l.productId === id);
function setQty(id, qty) {
  S.cart = S.cart.filter((l) => l.productId !== id);
  if (qty > 0) S.cart.push({ productId: id, qty });
  saveCart();
}
const PESOS = [250, 500, 750, 1000, 1500, 2000, 3000, 5000];

function viewMenu() {
  stop();
  const prods = S.cfg.products;
  const cats = [...new Set(prods.map((p) => p.category))];
  S.cat ||= cats[0];
  const list = h('div');
  const chips = h('div', { class: 'chips' });
  function draw() {
    clear(chips).append(...cats.map((c) => h('button', { class: 'chip' + (c === S.cat ? ' on' : ''), onclick: () => { S.cat = c; draw(); } }, c)));
    clear(list);
    for (const p of prods.filter((x) => x.category === S.cat)) {
      const line = inCart(p.id);
      let ctl;
      if (p.kind === 'unit') {
        ctl = h('div', { class: 'step' }, h('button', { 'aria-label': 'menos', onclick: () => { setQty(p.id, (line?.qty || 0) - 1); draw(); bar(); } }, '−'), h('b', {}, line?.qty || 0),
          h('button', { 'aria-label': 'mais', onclick: () => { setQty(p.id, Math.min(50, (line?.qty || 0) + 1)); draw(); bar(); } }, '+'));
      } else {
        const sel = h('select', { 'aria-label': 'Quantidade aproximada', onchange: () => { S.cart = S.cart.filter((l) => l.productId !== p.id); if (sel.value) S.cart.push({ productId: p.id, estGrams: Number(sel.value) }); saveCart(); bar(); draw(); } },
          h('option', { value: '' }, 'Quanto?'), PESOS.map((g) => h('option', { value: g, selected: line?.estGrams === g }, '~ ' + kg(g))));
        ctl = h('div', { style: 'min-width:120px' }, sel);
      }
      list.append(h('div', { class: 'card prod' + (S.pendingP === p.id ? ' hl' : ''), id: 'p-' + p.id },
        h('div', {}, h('div', { class: 'n' }, p.name), h('div', { class: 'd' }, p.note), h('div', { class: 'p' }, p.kind === 'peso' ? `${money(p.price)} / kg` : money(p.price))), ctl));
    }
  }
  const barBox = h('div', { class: 'bar' });
  function bar() {
    const n = S.cart.length;
    clear(barBox).append(h('div', { class: 'in' }, h('div', {}, h('b', {}, n ? `${n} ${n > 1 ? 'itens' : 'item'}` : 'Carrinho vazio'),
      h('div', { class: 'small muted' }, n ? (hasPeso() ? `${cartTotal() ? money(cartTotal()) + ' + ' : ''}itens a pesar` : money(cartTotal())) : 'Escolha o que vai levar')),
      h('button', { class: 'btn ouro', disabled: !n, onclick: viewCart }, 'Continuar')));
  }
  draw(); bar();
  mount(header(), h('div', { class: 'wrap' }, S.cfg.status.open ? null : h('div', { class: 'alert warn' }, `A loja está fechada agora. Você pode fazer um pedido online para retirar a partir das ${S.cfg.store.openTime}.`),
    h('div', { class: 'row sp' }, h('h2', {}, `Olá, ${(S.me?.name || '').split(' ')[0]}!`), h('button', { class: 'btn ghost sm', onclick: viewOrders }, 'Meus pedidos')), chips, list), barBox);
  if (S.pendingP) {
    const p = prods.find((x) => x.id === S.pendingP);
    if (p) { S.cat = p.category; if (p.kind === 'unit' && !inCart(p.id)) { setQty(p.id, 1); } draw(); bar(); document.getElementById('p-' + p.id)?.scrollIntoView({ block: 'center' }); toast(p.kind === 'unit' ? `${p.name} adicionado. Toque em Continuar para pagar.` : `${p.name}: escolha a quantidade aproximada. O valor final sai depois de pesar.`); }
    S.pendingP = null; history.replaceState(null, '', '/');
  }
}

// ---------- carrinho ----------
function viewCart() {
  stop();
  const st = S.cfg.status, slots = S.cfg.slots;
  let canal = st.open ? 'presencial' : 'online';
  const nodes = S.cart.map((l) => { const p = S.cfg.products.find((x) => x.id === l.productId); return h('div', { class: 'row sp', style: 'padding:6px 0' }, h('div', {}, h('b', {}, p.name), h('div', { class: 'small muted' }, p.kind === 'unit' ? `${l.qty} × ${money(p.price)}` : `~ ${kg(l.estGrams)} · valor após pesar`)), h('b', {}, p.kind === 'unit' ? money(p.price * l.qty) : '—')); });
  const sel = h('select', {}, slots.slots.map((s) => h('option', { value: s.iso }, `${slots.day} às ${s.label}`)));
  const slotBox = h('div', { class: canal === 'online' ? '' : 'hide' }, h('label', {}, 'Retirar até'), slots.slots.length ? sel : h('div', { class: 'alert bad' }, 'Sem horários disponíveis.'));
  const r = (v, txt, dis) => h('label', { class: 'card row', style: 'font-weight:600;margin:8px 0' + (dis ? ';opacity:.5' : '') }, h('input', { type: 'radio', name: 'canal', value: v, checked: v === canal, disabled: dis, onchange: () => { canal = v; slotBox.classList.toggle('hide', v !== 'online'); } }), txt);
  const err = h('div', { class: 'alert bad hide' });
  const go = h('button', { class: 'btn ouro block' }, hasPeso() ? 'Fazer pedido (pagar depois de pesar)' : 'Fazer pedido e pagar');
  go.addEventListener('click', async () => {
    go.disabled = true; err.classList.add('hide');
    try {
      const o = await A('/api/orders', { method: 'POST', body: { channel: canal, pickupIso: canal === 'online' ? sel.value : undefined, items: S.cart.map((l) => ({ productId: l.productId, qty: l.qty, estGrams: l.estGrams })) } });
      S.cart = []; saveCart(); viewOrder(o.id);
    } catch (e) { err.textContent = e.message; err.classList.remove('hide'); go.disabled = false; }
  });
  mount(header('Seu pedido'), h('div', { class: 'wrap' }, h('button', { class: 'btn ghost sm', onclick: viewMenu }, '← Voltar ao cardápio'), h('h2', { style: 'margin-top:12px' }, 'Resumo'), h('div', { class: 'card' }, nodes,
    hasPeso() ? h('div', { class: 'alert info' }, 'Carnes vendidas por peso: o atendente pesa e o valor final aparece aqui para você pagar. Sem surpresa — você só paga o que vê.') : h('div', { class: 'row sp' }, h('b', {}, 'Total'), h('b', {}, money(cartTotal())))),
    h('h2', {}, 'Como você vai retirar?'), r('presencial', 'Estou na loja — retiro agora', !st.open), r('online', 'Pedido online — retiro mais tarde', !S.cfg.store.onlineEnabled), slotBox, err), h('div', { class: 'bar' }, h('div', { class: 'in' }, go)));
}

// ---------- pedidos ----------
async function viewOrders() {
  stop();
  const box = h('div', { class: 'wrap' }, h('button', { class: 'btn ghost sm', onclick: viewMenu }, '← Cardápio'), h('h2', { style: 'margin-top:12px' }, 'Meus pedidos'));
  mount(header('Meus pedidos'), box);
  try {
    const list = await A('/api/orders');
    if (!list.length) box.append(h('p', { class: 'muted' }, 'Você ainda não fez pedidos.'));
    for (const o of list) box.append(h('button', { class: 'card btn block', style: 'background:#fff;color:inherit;text-align:left;display:block', onclick: () => viewOrder(o.id) }, h('div', { class: 'row sp' }, h('b', {}, o.senha ? `Senha ${o.senha}` : `Pedido #${o.code}`), h('span', { class: 'badge' }, STATUS_LABEL[o.status])), h('div', { class: 'small muted' }, o.items.map((i) => i.name).join(', ')), o.totalCents != null ? h('b', {}, money(o.totalCents)) : null));
  } catch (e) { toast(e.message, 'bad'); }
}

let payUi = null; // dados de Pix da tela (QR é gerado ao escolher pagar)
function viewOrder(id) {
  stop();
  const box = h('div', { class: 'wrap' });
  mount(header('Seu pedido'), box);
  let first = true, lastKey = '';
  const tick = async () => {
    try {
      const o = await A('/api/orders/' + id);
      const key = JSON.stringify([o.status, o.totalCents, o.payment.method, o.payment.receiptCount, o.payment.agendadoSuspeito, o.senha]) + (o.status === 'COMPROVANTE_ENVIADO' ? Math.floor(Date.now() / 15000) : '');
      if (key !== lastKey || first) { lastKey = key; first = false; renderOrder(box, o); }
      if (['ENTREGUE', 'CANCELADO'].includes(o.status)) stop();
    } catch (e) { if (e.status === 401) { localStorage.removeItem('cc_token'); S.token = null; return viewRegister(); } }
  };
  tick(); S.timer = setInterval(tick, 3000);
}

function renderOrder(box, o) {
  clear(box);
  box.append(h('div', { class: 'row sp' }, h('button', { class: 'btn ghost sm', onclick: viewMenu }, '← Cardápio'), h('button', { class: 'btn ghost sm', onclick: viewOrders }, 'Meus pedidos')));
  const resumo = h('div', { class: 'card' }, h('div', { class: 'row sp' }, h('b', {}, `Pedido #${o.code}`), h('span', { class: 'badge' }, o.channel === 'online' ? 'Online' : 'Na loja')),
    o.items.map((i) => h('div', { class: 'row sp small', style: 'padding:3px 0' }, h('span', {}, i.kind === 'unit' ? `${i.qty}× ${i.name}` : `${i.name} ${i.grams ? '· ' + kg(i.grams) : '· ~' + kg(i.estGrams) + ' (a pesar)'}`), h('span', {}, i.totalCents != null ? money(i.totalCents) : 'a pesar'))),
    o.pickupBy ? h('div', { class: 'small muted' }, `Retirar até ${hhmm(o.pickupBy)}`) : null,
    h('div', { class: 'row sp', style: 'margin-top:6px' }, h('b', {}, 'Total'), h('b', {}, o.totalCents != null ? money(o.totalCents) : 'após pesar')));
  const p = o.payment;
  switch (o.status) {
    case 'AGUARDANDO_PESO': box.append(h('div', { class: 'card center' }, h('div', { class: 'spinner' }), h('h2', {}, 'Aguardando pesagem'), h('p', {}, 'Assim que o atendente pesar, o valor final aparece aqui para você pagar. Pode ficar com a tela aberta.')), resumo); break;
    case 'AGUARDANDO_PAGAMENTO': case 'EXPIRADO': box.append(resumo, payBlock(o)); break;
    case 'COMPROVANTE_ENVIADO': box.append(waitBlock(o), resumo); break;
    case 'PAGO': box.append(h('div', { class: 'card center' }, h('span', { class: 'badge ok' }, '✅ Pagamento confirmado'), h('div', { class: 'muted' }, 'Sua senha'), h('div', { class: 'senha' }, o.senha), h('b', {}, (S.me?.name || '').split(' ')[0]), h('p', { class: 'muted' }, 'Fique de olho na tela da loja. Avisamos no seu WhatsApp quando estiver pronto.')), resumo); break;
    case 'PRONTO': box.append(h('div', { class: 'card center' }, h('span', { class: 'badge ok' }, '🥩 PRONTO PARA RETIRAR'), h('div', { class: 'senha pronto' }, o.senha), h('p', {}, 'Apresente esta senha no balcão de retirada.')), resumo); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); break;
    case 'ENTREGUE': box.append(h('div', { class: 'card center' }, h('h2', {}, 'Pedido entregue. Obrigado! 💙'), h('button', { class: 'btn ouro', onclick: viewMenu }, 'Fazer novo pedido')), resumo); break;
    case 'CANCELADO': box.append(h('div', { class: 'alert bad' }, 'Este pedido foi cancelado.'), resumo); break;
  }
  if (['AGUARDANDO_PESO', 'AGUARDANDO_PAGAMENTO', 'EXPIRADO'].includes(o.status)) box.append(h('button', { class: 'btn ghost block', style: 'margin-top:8px', onclick: async () => { if (confirm('Cancelar este pedido?')) { try { await A(`/api/orders/${o.id}/cancel`, { method: 'POST' }); } catch (e) { toast(e.message, 'bad'); } } } }, 'Cancelar pedido'));
}

const AVISO_AGENDADO = () => h('div', { class: 'alert bad' }, '⚠️ PAGUE NA HORA. ', h('b', {}, 'Pix agendado não vale'), ' — ele só cai no dia marcado e seu pedido não será liberado. Se o app do banco perguntar "quando pagar?", escolha ', h('b', {}, '"Agora"'), '.');

function payBlock(o) {
  const p = o.payment, c = h('div');
  if (o.status === 'EXPIRADO') c.append(h('div', { class: 'alert warn' }, 'O tempo para pagar terminou. Gere um novo pagamento abaixo.'));
  const err = h('div', { class: 'alert bad hide' });
  const start = async (method) => {
    err.classList.add('hide');
    try { const v = await A(`/api/orders/${o.id}/pay`, { method: 'POST', body: { method } }); payUi = v.payment; if (method === 'cartao' && v.payment.checkoutUrl) window.open(v.payment.checkoutUrl, '_blank', 'noopener'); renderOrder(c.closest('.wrap'), v); } catch (e) { err.textContent = e.message; err.classList.remove('hide'); }
  };
  if (!p.method || o.status === 'EXPIRADO') {
    c.append(AVISO_AGENDADO(), h('h2', { style: 'margin-top:14px' }, `Pagar ${money(o.totalCents)}`), h('button', { class: 'btn ouro block', onclick: () => start('pix') }, '💠 Pagar com Pix'));
    if (S.cfg.cardEnabled) c.append(h('button', { class: 'btn block', style: 'margin-top:10px', onclick: () => start('cartao') }, '💳 Cartão de crédito / débito'));
    c.append(err); return c;
  }
  if (p.method === 'cartao') {
    c.append(h('div', { class: 'card center' }, h('h2', {}, 'Pagamento com cartão'), S.cfg.mode === 'demo' ? h('p', { class: 'muted' }, 'Demonstração: o checkout real do cartão abre quando o Asaas estiver ligado.') : h('p', {}, 'Conclua o pagamento na página segura que abriu. Quando o banco aprovar, esta tela atualiza sozinha.'), p.checkoutUrl ? h('a', { class: 'btn ouro', href: p.checkoutUrl, target: '_blank', rel: 'noopener' }, 'Abrir página de pagamento') : null));
  } else if (payUi?.pix) {
    const px = payUi.pix;
    const qr = h('div', { class: 'pix-qr' }); qr.innerHTML = px.qrSvg || ''; // SVG gerado pelo nosso servidor
    c.append(AVISO_AGENDADO(), h('div', { class: 'card center' }, h('h2', {}, `Pix ${money(o.totalCents)}`), qr, h('div', { class: 'copia' }, px.payload),
      h('button', { class: 'btn ouro block', style: 'margin-top:8px', onclick: async () => { await navigator.clipboard?.writeText(px.payload); toast('Código Pix copiado. Abra o app do seu banco e cole em "Pix copia e cola".', 'ok'); } }, 'Copiar código Pix'),
      h('div', { class: 'small muted', style: 'margin-top:8px' }, `Vale por ${S.cfg.store.payWindowMinutes} minutos. Pague agora, na hora.`)));
  } else {
    c.append(h('button', { class: 'btn ouro block', onclick: () => start('pix') }, 'Mostrar o Pix de novo'));
  }
  c.append(receiptBlock(o), err);
  if (S.cfg.mode === 'demo') c.append(h('div', { class: 'card', style: 'border:2px dashed #999' }, h('b', {}, '🧪 Demonstração'), h('p', { class: 'small muted' }, 'Simula o aviso do banco, sem cobrar nada.'), h('button', { class: 'btn ghost block', onclick: async () => { try { await A(`/api/orders/${o.id}/demo-pay`, { method: 'POST' }); } catch (e) { toast(e.message, 'bad'); } } }, 'Simular pagamento confirmado')));
  return c;
}

function receiptBlock(o) {
  const wa = S.cfg.store.whatsappStore;
  const msg = encodeURIComponent(`Comprovante do pedido #${o.code} — ${S.me?.name || ''}`);
  const file = h('input', { type: 'file', accept: 'image/*,application/pdf', class: 'hide' });
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    try { await A(`/api/orders/${o.id}/receipt`, { method: 'PUT', raw: f, headers: { 'Content-Type': f.type } }); toast('Comprovante enviado!', 'ok'); } catch (e) { toast(e.message, 'bad'); }
  });
  const auto = S.cfg.mode === 'asaas';
  return h('div', { class: 'card' }, h('h3', {}, 'Já pagou?'), h('p', { class: 'small muted' }, auto ? 'Normalmente nem precisa fazer nada: assim que o banco avisar, sua senha aparece aqui. Se demorar, envie o comprovante.' : 'Envie o comprovante para o atendente conferir. Sua senha sai quando o pagamento for confirmado.'),
    h('a', { class: 'btn ok block', href: `https://wa.me/${wa}?text=${msg}`, target: '_blank', rel: 'noopener', onclick: () => A(`/api/orders/${o.id}/receipt-sent`, { method: 'POST' }).catch(() => {}) }, '📲 Enviar comprovante pelo WhatsApp'),
    h('button', { class: 'btn ghost block', style: 'margin-top:8px', onclick: () => file.click() }, '📎 Enviar foto do comprovante aqui'), file);
}

function waitBlock(o) {
  const p = o.payment, ageS = p.lastReceiptAt ? (Date.now() - Date.parse(p.lastReceiptAt)) / 1000 : 0;
  const late = ageS > 90 || p.agendadoSuspeito;
  return h('div', {}, h('div', { class: 'card center' }, h('div', { class: 'spinner' }), h('h2', {}, 'Conferindo seu pagamento'), h('p', {}, p.receiptCount ? 'Recebemos seu comprovante. Estamos conferindo com o banco — assim que cair, sua senha aparece aqui e chega no seu WhatsApp.' : 'Aguardando o comprovante. Envie pelo WhatsApp ou por aqui.')),
    late ? h('div', { class: 'alert bad' }, '⚠️ O banco ainda não confirmou o valor. ', h('b', {}, 'Você agendou o Pix?'), ' Pix agendado só cai na data marcada. Abra o app do banco, ', h('b', {}, 'cancele o agendamento'), ' e pague de novo, na hora. Pode tocar abaixo para gerar um novo pagamento.') : null,
    late ? h('button', { class: 'btn ouro block', onclick: async () => { try { await A(`/api/orders/${o.id}/pay`, { method: 'POST', body: { method: 'pix' } }); } catch (e) { toast(e.message, 'bad'); } } }, 'Gerar novo Pix agora') : null,
    h('div', { style: 'margin-top:10px' }, receiptBlock(o)));
}

// ---------- início ----------
(async function boot() {
  try {
    S.cfg = await api('/api/config');
    if (S.token) { try { S.me = await A('/api/me'); } catch { S.token = null; localStorage.removeItem('cc_token'); } }
    S.token ? viewMenu() : viewRegister();
  } catch (e) { mount(h('div', { class: 'wrap' }, h('div', { class: 'alert bad' }, 'Não consegui abrir agora. Verifique sua internet e tente de novo.'))); }
})();
