import { h, api, money, kg, hhmm, clear, toast, beep, reaisToCents, STATUS_LABEL } from './common.js';

const app = document.getElementById('app');
const S = { role: null, data: null, mute: false, es: null, tick: null };
const A = (p, o) => api(p, o);

function login(msg) {
  const pin = h('input', { type: 'password', class: 'pin', inputmode: 'numeric', autocomplete: 'off', maxlength: 12, 'aria-label': 'PIN' });
  const err = h('div', { class: 'alert bad ' + (msg ? '' : 'hide') }, msg);
  const form = h('form', { class: 'card', style: 'max-width:380px;margin:12vh auto' }, h('div', { class: 'center' }, h('img', { src: '/assets/logo.png', width: 90, height: 90, alt: '' }), h('h2', {}, 'Tablet do atendente'), h('p', { class: 'muted' }, 'Digite o PIN')), pin, err, h('button', { class: 'btn ouro block', style: 'margin-top:12px' }, 'Entrar'));
  form.addEventListener('submit', async (e) => { e.preventDefault(); try { const r = await A('/api/staff/login', { method: 'POST', body: { pin: pin.value } }); S.role = r.role; beep(1, 660); start(); } catch (x) { err.textContent = x.message; err.classList.remove('hide'); pin.value = ''; } });
  clear(app).append(form); pin.focus();
}

async function load() {
  try { S.data = await A('/api/staff/orders'); render(); } catch (e) { if (e.status === 401) { stopAll(); login('Sessão expirada. Entre de novo.'); } }
}
function stopAll() { S.es?.close(); clearInterval(S.tick); }
function start() {
  stopAll(); load();
  S.es = new EventSource('/api/staff/stream');
  S.es.addEventListener('change', load);
  for (const ev of ['receipt', 'paid', 'ready']) S.es.addEventListener(ev, () => { if (!S.mute) beep(ev === 'receipt' ? 3 : 2, ev === 'paid' ? 1040 : 880); });
  S.es.onerror = () => {};
  S.tick = setInterval(load, 20000); // reserva caso o stream caia
}

const ageMin = (iso) => Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
const FLAGS = { pix_agendado_suspeito: ['bad', '⚠ POSSÍVEL PIX AGENDADO'], comprovante_repetido: ['bad', '⚠ COMPROVANTE JÁ USADO EM OUTRO PEDIDO'], valor_diferente: ['bad', '⚠ VALOR RECEBIDO DIFERENTE'], pagamento_duplicado: ['bad', '⚠ PAGAMENTO DUPLICADO — DEVOLVER'], pagamento_tardio: ['warn', 'Pagou depois do prazo'], pagamento_apos_cancelamento: ['bad', '⚠ PAGOU DEPOIS DE CANCELAR — DEVOLVER'] };

function payBadge(o) {
  const p = o.payment;
  if (p.status === 'confirmado') return p.confirmedBy === 'banco' ? h('span', { class: 'badge ok' }, '✅ CONFIRMADO PELO BANCO') : p.confirmedBy === 'vendedor' ? h('span', { class: 'badge warn' }, '🟡 Conferido pelo vendedor') : h('span', { class: 'badge' }, '🧪 Simulado');
  if (o.status === 'COMPROVANTE_ENVIADO') return h('span', { class: 'badge warn' }, '⏳ COMPROVANTE RECEBIDO — BANCO NÃO CONFIRMOU');
  if (o.status === 'AGUARDANDO_PAGAMENTO') return h('span', { class: 'badge' }, p.method ? `Aguardando ${p.method === 'pix' ? 'Pix' : 'cartão'}` : 'Cliente escolhendo pagamento');
  return h('span', { class: 'badge' }, STATUS_LABEL[o.status]);
}

function card(o) {
  const risco = o.payment.flags.some((f) => FLAGS[f]?.[0] === 'bad') && !['ENTREGUE', 'CANCELADO'].includes(o.status);
  const itens = h('ul', {}, o.items.map((i) => h('li', {}, i.kind === 'unit' ? `${i.qty}× ${i.name}` : `${i.name} — ${i.grams ? kg(i.grams) + ' = ' + money(i.totalCents) : '~' + kg(i.estGrams) + ' (pesar)'}`)));
  const acts = h('div', { class: 'acts' });
  const btn = (txt, cls, fn) => acts.append(h('button', { class: 'btn sm ' + cls, onclick: fn }, txt));
  if (o.status === 'AGUARDANDO_PESO') btn('⚖️ Pesar', 'ouro', () => dlgWeigh(o));
  if (['COMPROVANTE_ENVIADO', 'AGUARDANDO_PAGAMENTO', 'EXPIRADO'].includes(o.status) && o.totalCents != null) {
    if (S.data.mode === 'asaas') btn('🔄 Conferir no banco', 'ghost', () => act(o, 'check'));
    btn('💰 Caiu na conta', 'ok', () => dlgConfirm(o));
  }
  if (o.payment.receipts.some((r) => r.hasFile)) btn('🧾 Ver comprovante', 'ghost', () => dlgReceipt(o));
  if (o.status === 'PAGO') btn('🔔 Pronto / chamar', 'ouro', () => act(o, 'ready'));
  if (['PAGO', 'PRONTO'].includes(o.status)) btn('✔ Entregue', 'ok', () => act(o, 'delivered'));
  if (!['ENTREGUE', 'CANCELADO'].includes(o.status)) btn('Cancelar', 'ghost', () => { if (confirm(`Cancelar o pedido de ${o.name}?`)) act(o, 'cancel'); });
  const flags = o.payment.flags.map((f) => FLAGS[f] && h('div', { class: 'alert ' + FLAGS[f][0], style: 'margin:6px 0;padding:6px 8px;font-size:.85rem' }, FLAGS[f][1]));
  return h('div', { class: `ord s-${o.status}${risco ? ' risco' : ''}` },
    h('div', { class: 'row sp' }, h('div', { class: 'sn' }, o.senha || `#${o.code}`), h('div', { class: 'right small muted' }, o.channel === 'online' ? `Online · até ${hhmm(o.pickupBy)}` : 'Na loja', h('br'), `há ${ageMin(o.createdAt)} min`)),
    h('div', { class: 'nm' }, o.name), h('div', { class: 'small muted' }, `CPF ${o.cpfMasked} · ${o.phone.replace(/^55(\d\d)(\d+)(\d{4})$/, '($1) $2-$3')}`),
    itens, h('div', { class: 'row sp' }, h('b', {}, o.totalCents != null ? money(o.totalCents) : 'a pesar')), h('div', { style: 'margin:6px 0' }, payBadge(o)), flags, acts);
}

function render() {
  const { orders, inbox } = S.data;
  const by = (f) => orders.filter(f).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const cols = [
    ['A conferir pagamento', by((o) => o.status === 'COMPROVANTE_ENVIADO' || (o.status === 'AGUARDANDO_PAGAMENTO' && o.payment.method) || o.status === 'EXPIRADO' && o.payment.receipts.length)],
    ['A pesar', by((o) => o.status === 'AGUARDANDO_PESO')],
    ['Fila — pagos', by((o) => o.status === 'PAGO').sort((a, b) => (a.pickupBy || a.createdAt).localeCompare(b.pickupBy || b.createdAt))],
    ['Prontos', by((o) => o.status === 'PRONTO')],
  ];
  const top = h('div', { class: 'top' }, h('img', { src: '/assets/logo.png', alt: '' }), h('div', { class: 't' }, h('b', {}, 'Central Carnes — Tablet'), h('span', {}, `Pagamento: ${{ demo: 'DEMONSTRAÇÃO', chave: 'Pix pela chave (conferência manual)', asaas: 'Asaas (automático)' }[S.data.mode]} · ${S.role}`)),
    h('a', { class: 'btn sm ghost', href: '/painel', target: '_blank' }, 'Painel TV'), S.role === 'gerente' ? h('a', { class: 'btn sm ghost', href: '/admin' }, 'Admin') : null,
    h('button', { class: 'btn sm ghost', onclick: () => { S.mute = !S.mute; render(); } }, S.mute ? '🔕' : '🔔'),
    h('button', { class: 'btn sm ghost', onclick: async () => { await A('/api/staff/logout', { method: 'POST' }); stopAll(); login(); } }, 'Sair'));
  const board = h('div', { class: 'board' }, cols.map(([t, list]) => h('div', { class: 'col' }, h('h2', {}, t, h('span', {}, list.length)), list.length ? list.map(card) : h('p', { class: 'muted small center' }, '—'))));
  const msgs = inbox.length ? h('div', { class: 'card', style: 'margin:0 12px 24px' }, h('h3', {}, `Mensagens do WhatsApp sem pedido (${inbox.length})`), inbox.map((m) => h('div', { class: 'row sp wrapr', style: 'padding:6px 0;border-top:1px solid #e3e6f2' },
    h('div', {}, h('b', {}, m.name || m.from), h('div', { class: 'small muted' }, `${hhmm(m.at)} · ${m.text || (m.hasFile ? '(comprovante)' : '')}`)),
    h('div', { class: 'row' }, m.hasFile ? h('button', { class: 'btn sm ghost', onclick: () => dlgImg(`/api/staff/inbox/${m.id}/file`, m.mime) }, 'Ver') : null, m.hasFile ? h('button', { class: 'btn sm', onclick: () => dlgAttach(m) }, 'Ligar a um pedido') : null, h('button', { class: 'btn sm ghost', onclick: async () => { await A(`/api/staff/inbox/${m.id}/dismiss`, { method: 'POST' }); load(); } }, 'Dispensar')))))
    : null;
  clear(app).append(...[top, board, msgs].filter(Boolean));
}

async function act(o, name, body = {}) {
  try { await A(`/api/staff/orders/${o.id}/${name}`, { method: 'POST', body }); if (name === 'confirm' || name === 'check') toast('Pagamento confirmado. Senha liberada.', 'ok'); load(); } catch (e) { toast(e.message, 'bad'); }
}

function modal(title, ...body) {
  const d = h('dialog', {}, h('h2', {}, title), ...body);
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal(); return d;
}

function dlgWeigh(o) {
  const rows = o.items.map((it, index) => it.kind !== 'peso' ? null : { it, index, g: h('input', { type: 'number', inputmode: 'numeric', min: 10, step: 5, placeholder: 'gramas', value: it.grams || '' }), v: h('input', { type: 'text', inputmode: 'decimal', placeholder: 'ou valor R$' }), out: h('b', {}, '') }).filter(Boolean);
  const upd = () => rows.forEach((r) => { const g = Number(r.g.value); r.out.textContent = r.v.value ? money(reaisToCents(r.v.value) || 0) : g ? money(Math.round((r.it.unitPrice * g) / 1000)) : ''; });
  rows.forEach((r) => { r.g.addEventListener('input', () => { r.v.value = ''; upd(); }); r.v.addEventListener('input', upd); });
  const d = modal('Pesar pedido ' + (o.senha || '#' + o.code), h('p', { class: 'muted small' }, `${o.name} — o cliente só paga depois de ver o valor final.`),
    rows.map((r) => h('div', { class: 'card' }, h('b', {}, r.it.name), h('div', { class: 'small muted' }, `${money(r.it.unitPrice)}/kg · cliente pediu ~${kg(r.it.estGrams)}`), h('div', { class: 'row', style: 'margin-top:6px' }, r.g, r.v), h('div', { class: 'right' }, r.out))),
    h('div', { class: 'row sp' }, h('button', { class: 'btn ghost', onclick: () => d.close() }, 'Voltar'), h('button', { class: 'btn ok', onclick: async () => {
      const weights = rows.map((r) => r.v.value ? { index: r.index, valueCents: reaisToCents(r.v.value), grams: Number(r.g.value) || undefined } : { index: r.index, grams: Number(r.g.value) });
      await act(o, 'weigh', { weights }); d.close(); } }, 'Enviar valor ao cliente')));
  upd();
}

function dlgConfirm(o) {
  const asaasWarn = S.data.mode === 'asaas' ? h('div', { class: 'alert warn' }, 'Com o Asaas ligado o banco confirma sozinho. Use isto só em exceção (exige gerente).') : null;
  const v = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Ex.: ' + (o.totalCents / 100).toFixed(2).replace('.', ','), autofocus: true });
  const sched = h('input', { type: 'checkbox' });
  const d = modal('Confirmar que o dinheiro entrou', asaasWarn, h('div', { class: 'alert info' }, `Abra o app do banco e veja se entrou ${money(o.totalCents)} de ${o.name} AGORA.`),
    h('div', { class: 'alert bad', style: 'font-size:.9rem' }, 'Cuidado: comprovante não prova nada. Pix AGENDADO mostra comprovante, mas o dinheiro só cai depois. Só confirme se o valor aparece no extrato.'),
    h('label', {}, 'Valor que entrou (R$)'), v,
    h('label', { class: 'row', style: 'font-weight:400;margin-top:12px' }, sched, h('span', { class: 'small' }, 'Conferi no extrato: o valor está disponível agora (não é agendado).')),
    h('div', { class: 'row sp', style: 'margin-top:14px' }, h('button', { class: 'btn ghost', onclick: () => d.close() }, 'Voltar'), h('button', { class: 'btn ok', onclick: async () => { if (!sched.checked) return toast('Marque que conferiu no extrato.', 'bad'); await act(o, 'confirm', { valueSeenCents: reaisToCents(v.value) }); d.close(); } }, 'Confirmar e liberar senha')));
}

function dlgImg(url, mime) {
  const d = modal('Comprovante', mime === 'application/pdf' ? h('a', { class: 'btn', href: url, target: '_blank', rel: 'noopener' }, 'Abrir PDF') : h('img', { class: 'rec', src: url, alt: 'Comprovante' }), h('button', { class: 'btn ghost block', onclick: () => d.close() }, 'Fechar'));
}
function dlgReceipt(o) {
  const rs = o.payment.receipts.filter((r) => r.hasFile);
  const r = rs.at(-1);
  dlgImg(`/api/staff/receipts/${o.id}/${r.id}`, r.mime);
}
function dlgAttach(m) {
  const abertos = S.data.orders.filter((o) => ['AGUARDANDO_PAGAMENTO', 'COMPROVANTE_ENVIADO', 'EXPIRADO'].includes(o.status));
  const d = modal('Ligar comprovante a um pedido', abertos.length ? abertos.map((o) => h('button', { class: 'btn ghost block', style: 'margin:6px 0;justify-content:space-between', onclick: async () => { await A(`/api/staff/inbox/${m.id}/attach`, { method: 'POST', body: { orderId: o.id } }); d.close(); load(); } }, h('span', {}, `#${o.code} ${o.name}`), h('b', {}, o.totalCents != null ? money(o.totalCents) : ''))) : h('p', {}, 'Nenhum pedido aguardando pagamento.'), h('button', { class: 'btn ghost block', onclick: () => d.close() }, 'Fechar'));
}

(async () => { try { const r = await A('/api/staff/me'); if (r.role) { S.role = r.role; start(); } else login(); } catch { login(); } })();
