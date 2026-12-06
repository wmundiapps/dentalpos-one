// Regras do negócio: pedidos, pesagem, pagamento, senha e filas.
import { db, save } from './store.mjs';
import { EventEmitter } from 'node:events';
import { uid, brParts, hhmmToMin, minToHhmm, brIso, addDays, samePhone, maskCpf, sha256, money } from './util.mjs';

export const bus = new EventEmitter();
export const changed = () => { save(); bus.emit('change'); };

export const ABERTOS = ['AGUARDANDO_PESO', 'AGUARDANDO_PAGAMENTO', 'COMPROVANTE_ENVIADO'];
export class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (msg, status = 400) => { throw new HttpError(status, msg); };

const log = (order, who, what) => { (order.history ||= []).push({ at: new Date().toISOString(), who, what }); order.updatedAt = new Date().toISOString(); };

// ---------- loja / horários ----------
export function storeStatus(now = new Date()) {
  const s = db.settings, t = brParts(now);
  const open = hhmmToMin(s.openTime), close = hhmmToMin(s.closeTime);
  return { open: t.minutes >= open && t.minutes < close, openTime: s.openTime, closeTime: s.closeTime, lastPickup: s.lastPickup, now: t };
}

/** Horários de retirada: a cada 15 min, de agora+preparo até o limite (ex.: 13:00). Se já passou, amanhã. */
export function pickupSlots(now = new Date()) {
  const s = db.settings, t = brParts(now);
  const open = hhmmToMin(s.openTime), last = hhmmToMin(s.lastPickup);
  const gen = (date, from) => {
    const out = [];
    let m = Math.ceil(from / 15) * 15;
    for (; m <= last; m += 15) out.push({ iso: brIso(date, m), label: minToHhmm(m) });
    return out;
  };
  const hoje = gen(t.date, Math.max(open, t.minutes + Number(s.prepMinutes)));
  if (hoje.length) return { day: 'hoje', date: t.date, slots: hoje };
  const amanha = addDays(t.date, 1);
  return { day: 'amanhã', date: amanha, slots: gen(amanha, open + Number(s.prepMinutes)) };
}

// ---------- cliente ----------
export const publicProduct = (p) => ({ id: p.id, name: p.name, category: p.category, kind: p.kind, price: p.price, note: p.note, available: p.available, online: p.online });

// ---------- pedidos ----------
function codigoUnico() {
  const usados = new Set(db.orders.filter((o) => Date.now() - Date.parse(o.createdAt) < 7 * 864e5).map((o) => o.code));
  for (let i = 0; i < 50; i++) { const c = String(1000 + Math.floor(Math.random() * 9000)); if (!usados.has(c)) return c; }
  return String(Date.now()).slice(-6);
}

export function createOrder(customer, { items, channel, pickupIso }) {
  const s = db.settings;
  if (!Array.isArray(items) || !items.length || items.length > 30) bad('Escolha pelo menos um item.');
  if (!['presencial', 'online'].includes(channel)) bad('Escolha como será o pedido.');
  const abertos = db.orders.filter((o) => o.customerId === customer.id && ABERTOS.includes(o.status));
  if (abertos.length >= 3) bad('Você já tem 3 pedidos aguardando. Conclua ou cancele um deles.');

  let pickupBy = null;
  if (channel === 'presencial') {
    if (!storeStatus().open) bad(`A loja está fechada agora (abre às ${s.openTime}). Faça um pedido online para retirar depois.`);
  } else {
    if (!s.onlineEnabled) bad('Pedidos online estão desligados no momento.');
    const { slots } = pickupSlots();
    if (!slots.some((x) => x.iso === pickupIso)) bad('Escolha um horário de retirada válido.');
    pickupBy = pickupIso;
  }

  const lines = items.map((it) => {
    const p = db.products.find((x) => x.id === it.productId);
    if (!p || !p.available) bad(`"${p?.name ?? 'Item'}" não está disponível agora.`);
    if (channel === 'online' && !p.online) bad(`"${p.name}" só é vendido no balcão.`);
    if (p.kind === 'unit') {
      const qty = Number(it.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 50) bad('Quantidade inválida.');
      return { productId: p.id, name: p.name, kind: 'unit', unitPrice: p.price, qty, totalCents: p.price * qty };
    }
    const est = Number(it.estGrams);
    if (!Number.isInteger(est) || est < 100 || est > 20000) bad('Informe uma quantidade aproximada (entre 100 g e 20 kg).');
    return { productId: p.id, name: p.name, kind: 'peso', unitPrice: p.price, estGrams: est, grams: null, totalCents: null };
  });

  const order = {
    id: uid(), code: codigoUnico(), customerId: customer.id, name: customer.name, phone: customer.phone,
    channel, pickupBy, items: lines, senha: null, createdAt: new Date().toISOString(), updatedAt: '',
    history: [], payment: { method: null, status: 'pendente', receipts: [], flags: [], providerIds: [] },
  };
  order.totalCents = lines.every((l) => l.totalCents != null) ? lines.reduce((a, l) => a + l.totalCents, 0) : null;
  order.status = order.totalCents == null ? 'AGUARDANDO_PESO' : 'AGUARDANDO_PAGAMENTO';
  log(order, customer.name, `Pedido criado (${channel})`);
  db.orders.push(order);
  changed();
  return order;
}

/** Atendente pesa: weights = [{index, grams? , valueCents?}] — por gramas ou valor direto. */
export function weighOrder(order, weights, who) {
  if (order.status !== 'AGUARDANDO_PESO') bad('Este pedido não está aguardando pesagem.', 409);
  for (const w of weights || []) {
    const it = order.items[w.index];
    if (!it || it.kind !== 'peso') bad('Item inválido.');
    if (w.valueCents != null) {
      const v = Math.round(Number(w.valueCents));
      if (!(v > 0 && v < 5_000_000)) bad('Valor inválido.');
      it.totalCents = v; it.grams = w.grams ? Math.round(Number(w.grams)) : null;
    } else {
      const g = Math.round(Number(w.grams));
      if (!(g >= 10 && g <= 50000)) bad('Peso inválido (em gramas).');
      it.grams = g; it.totalCents = Math.round((it.unitPrice * g) / 1000);
    }
  }
  if (order.items.some((i) => i.totalCents == null)) { changed(); bad('Falta pesar algum item.'); }
  order.totalCents = order.items.reduce((a, l) => a + l.totalCents, 0);
  order.status = 'AGUARDANDO_PAGAMENTO';
  order.payment.method = null; order.payment.pix = null; order.payment.expiresAt = null;
  log(order, who, `Pesado — total ${money(order.totalCents)}`);
  changed();
  return order;
}

export function startPayment(order, method, extra) {
  if (!['AGUARDANDO_PAGAMENTO', 'COMPROVANTE_ENVIADO', 'EXPIRADO'].includes(order.status)) bad('Este pedido não pode ser pago agora.', 409);
  if (order.totalCents == null) bad('Aguarde a pesagem para pagar.', 409);
  const p = order.payment;
  p.method = method;
  p.createdAt = new Date().toISOString();
  p.expiresAt = new Date(Date.now() + db.settings.payWindowMinutes * 60000).toISOString();
  Object.assign(p, extra);
  if (order.status === 'EXPIRADO') order.status = 'AGUARDANDO_PAGAMENTO';
  log(order, order.name, `Escolheu ${method}`);
  changed();
}

function nextSenha(channel) {
  const t = brParts().date, c = db.counters;
  if (c.date !== t) { c.date = t; c.seq = { P: 0, O: 0 }; }
  const letter = channel === 'online' ? 'O' : 'P';
  c.seq[letter] += 1;
  return `${letter}${String(c.seq[letter]).padStart(3, '0')}`;
}

/** Confirma pagamento. by = 'banco' (webhook/consulta ao Asaas) | 'vendedor' | 'demo'. */
export function confirmPayment(order, by, who, { providerId, note } = {}) {
  const p = order.payment;
  if (['PAGO', 'PRONTO', 'ENTREGUE'].includes(order.status)) {
    if (providerId && !p.providerIds.includes(providerId)) { p.flags.push('pagamento_duplicado'); log(order, who, 'Pagamento duplicado recebido — conferir devolução'); changed(); }
    return order;
  }
  if (order.status === 'CANCELADO') { p.flags.push('pagamento_apos_cancelamento'); log(order, who, 'Pagamento recebido depois do cancelamento — devolver'); changed(); return order; }
  if (order.totalCents == null) bad('Pedido ainda não foi pesado.', 409);
  if (order.status === 'EXPIRADO') p.flags.push('pagamento_tardio');
  p.status = 'confirmado'; p.confirmedBy = by; p.confirmedAt = new Date().toISOString(); p.confirmedWho = who; if (note) p.note = note;
  order.senha = nextSenha(order.channel);
  order.status = 'PAGO';
  log(order, who, `Pagamento confirmado (${by}) — senha ${order.senha}`);
  changed();
  bus.emit('paid', order);
  return order;
}

// ---------- comprovantes ----------
const AGENDADO = /agend|programad|futur/i;

/** Registra comprovante (WhatsApp ou envio pelo app). Nunca libera a senha: só marca "a conferir". */
export function attachReceipt(order, { file, source, text, mime, buf }) {
  const hash = buf ? sha256(buf) : null;
  const flags = [];
  if (hash) {
    const outro = db.orders.find((o) => o.id !== order.id && o.payment.receipts.some((r) => r.hash === hash));
    if (outro) flags.push('comprovante_repetido');
  }
  if (text && AGENDADO.test(text)) flags.push('pix_agendado_suspeito');
  const r = { id: uid(), file, source, text: text || '', mime, hash, at: new Date().toISOString(), flags };
  order.payment.receipts.push(r);
  for (const f of flags) if (!order.payment.flags.includes(f)) order.payment.flags.push(f);
  if (['AGUARDANDO_PAGAMENTO', 'EXPIRADO'].includes(order.status)) order.status = 'COMPROVANTE_ENVIADO';
  log(order, order.name, `Comprovante enviado (${source})`);
  changed();
  bus.emit('receipt', order, r);
  return r;
}

/** Acha o pedido aberto de quem escreveu no WhatsApp: pelo código (#1234) ou pelo telefone. */
export function matchOrderForMessage(from, text) {
  const code = /#?\b(\d{4,6})\b/.exec(text || '')?.[1];
  const abertos = db.orders.filter((o) => ABERTOS.includes(o.status) || o.status === 'EXPIRADO').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (code) { const o = abertos.find((x) => x.code === code); if (o) return o; }
  return abertos.find((o) => samePhone(o.phone, from)) || null;
}

// ---------- fila ----------
export function setStatus(order, status, who) {
  const ok = { PRONTO: ['PAGO'], ENTREGUE: ['PRONTO', 'PAGO'] };
  if (!ok[status]?.includes(order.status)) bad('Mudança de situação não permitida.', 409);
  order.status = status;
  log(order, who, status === 'PRONTO' ? 'Chamou o cliente (pronto)' : 'Entregue');
  changed();
  if (status === 'PRONTO') bus.emit('ready', order);
  return order;
}

export function cancelOrder(order, who, role) {
  if (['ENTREGUE', 'CANCELADO'].includes(order.status)) bad('Pedido já encerrado.', 409);
  if (['PAGO', 'PRONTO'].includes(order.status) && role !== 'gerente') bad('Cancelar pedido pago exige o gerente (devolução).', 403);
  if (order.status === 'COMPROVANTE_ENVIADO' && role !== 'gerente') bad('Há comprovante enviado: só o gerente cancela.', 403);
  order.status = 'CANCELADO';
  log(order, who, 'Cancelado');
  changed();
  return order;
}

/** Sem comprovante e fora da janela de pagamento → expira. Com comprovante NUNCA some (fica para o atendente resolver). */
export function sweepExpired(now = Date.now()) {
  let n = 0;
  for (const o of db.orders) {
    if (o.status === 'AGUARDANDO_PAGAMENTO' && o.payment.expiresAt && Date.parse(o.payment.expiresAt) < now) { o.status = 'EXPIRADO'; log(o, 'sistema', 'Tempo para pagar acabou'); n++; }
    else if (o.status === 'AGUARDANDO_PAGAMENTO' && !o.payment.expiresAt && now - Date.parse(o.createdAt) > 30 * 60000) { o.status = 'EXPIRADO'; log(o, 'sistema', 'Pedido sem pagamento'); n++; }
    else if (o.status === 'AGUARDANDO_PESO' && now - Date.parse(o.createdAt) > 3 * 3600000) { o.status = 'EXPIRADO'; log(o, 'sistema', 'Não foi pesado a tempo'); n++; }
  }
  if (n) changed();
  return n;
}

// ---------- visões ----------
export function viewForCustomer(o) {
  const p = o.payment;
  return {
    id: o.id, code: o.code, status: o.status, channel: o.channel, pickupBy: o.pickupBy, senha: o.senha, items: o.items, totalCents: o.totalCents,
    createdAt: o.createdAt,
    payment: {
      method: p.method, status: p.status, expiresAt: p.expiresAt, confirmedBy: p.confirmedBy || null, checkoutUrl: p.checkoutUrl || null,
      pix: p.pix || null, receiptCount: p.receipts.length, lastReceiptAt: p.receipts.at(-1)?.at || null,
      agendadoSuspeito: p.flags.includes('pix_agendado_suspeito'),
    },
  };
}
export function viewForStaff(o) {
  const p = o.payment;
  return {
    id: o.id, code: o.code, status: o.status, channel: o.channel, pickupBy: o.pickupBy, senha: o.senha, name: o.name, phone: o.phone,
    cpfMasked: maskCpf(db.customers.find((c) => c.id === o.customerId)?.cpf), items: o.items, totalCents: o.totalCents, createdAt: o.createdAt, history: (o.history || []).slice(-8),
    payment: {
      method: p.method, status: p.status, confirmedBy: p.confirmedBy || null, confirmedAt: p.confirmedAt || null, expiresAt: p.expiresAt, flags: p.flags,
      receipts: p.receipts.map((r) => ({ id: r.id, source: r.source, at: r.at, mime: r.mime, text: r.text, flags: r.flags, hasFile: !!r.file })),
    },
  };
}
