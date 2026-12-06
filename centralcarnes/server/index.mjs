import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { db, DATA_DIR, flush } from './store.mjs';
import * as D from './domain.mjs';
import * as pay from './payments.mjs';
import * as wa from './whatsapp.mjs';
import { secrets, makeStaffToken, roleForPin, staffFrom, customerFrom, newCustomerToken, limited } from './auth.mjs';
import { waLink, fmtTel } from './qr.mjs';
import { uid, isValidCpf, onlyDigits, normalizePhone, samePhone, sha256, money, safeEqual } from './util.mjs';

const WEB = new URL('../web', import.meta.url).pathname;
const PORT = Number(process.env.PORT || 3000);
const send = (res, status, body, headers = {}) => { res.writeHead(status, headers); res.end(body); };
const json = (res, status, obj) => send(res, status, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
const ip = (req) => (process.env.TRUST_PROXY === '1' ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '') || req.socket.remoteAddress || '?';
const baseUrl = (req) => (process.env.PUBLIC_URL || `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host}`).replace(/\/$/, '');

async function readBody(req, limit = 1_000_000) {
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > limit) throw new D.HttpError(413, 'Arquivo grande demais.'); chunks.push(c); }
  return Buffer.concat(chunks);
}
const readJson = async (req) => { const b = await readBody(req); if (!b.length) return {}; try { return JSON.parse(b.toString('utf8')); } catch { throw new D.HttpError(400, 'JSON inválido.'); } };

// ---------- rotas ----------
const routes = [];
const on = (method, pattern, handler, opts = {}) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), handler, opts });

const needCustomer = (req) => customerFrom(req) || (() => { throw new D.HttpError(401, 'Faça seu cadastro para continuar.'); })();
const needStaff = (req, role) => {
  const s = staffFrom(req);
  if (!s) throw new D.HttpError(401, 'Entre com o PIN.');
  if (role === 'gerente' && s.role !== 'gerente') throw new D.HttpError(403, 'Só o gerente pode fazer isso.');
  return s;
};
const myOrder = (req, id) => {
  const c = needCustomer(req);
  const o = db.orders.find((x) => x.id === id && x.customerId === c.id);
  if (!o) throw new D.HttpError(404, 'Pedido não encontrado.');
  return [c, o];
};
const anyOrder = (id) => db.orders.find((x) => x.id === id) || (() => { throw new D.HttpError(404, 'Pedido não encontrado.'); })();

const publicSettings = () => { const { storeName, tagline, welcome, openTime, closeTime, lastPickup, onlineEnabled, whatsappStore, prepMinutes, payWindowMinutes } = db.settings; return { storeName, tagline, welcome, openTime, closeTime, lastPickup, onlineEnabled, whatsappStore, prepMinutes, payWindowMinutes }; };

on('GET', '/health', (req, res) => json(res, 200, { ok: true }));

on('GET', '/api/config', (req, res) => json(res, 200, {
  store: publicSettings(), status: D.storeStatus(), mode: pay.mode(), cardEnabled: pay.mode() !== 'chave',
  products: db.products.filter((p) => p.available).map(D.publicProduct), slots: D.pickupSlots(),
  whatsappConfigured: wa.configured(),
}));

on('POST', '/api/register', async (req, res) => {
  if (limited('reg:' + ip(req), 10, 3600000)) throw new D.HttpError(429, 'Muitas tentativas. Tente mais tarde.');
  const b = await readJson(req);
  const name = String(b.name || '').trim().replace(/\s+/g, ' ');
  const cpf = onlyDigits(b.cpf), phone = normalizePhone(b.phone);
  if (name.length < 3 || name.length > 80) throw new D.HttpError(400, 'Digite seu nome completo.');
  if (!isValidCpf(cpf)) throw new D.HttpError(400, 'CPF inválido. Confira os números.');
  if (!phone) throw new D.HttpError(400, 'Digite o WhatsApp com DDD.');
  if (b.consent !== true) throw new D.HttpError(400, 'Marque a autorização para continuar.');
  let c = db.customers.find((x) => x.cpf === cpf);
  const token = newCustomerToken();
  if (c) {
    if (!samePhone(c.phone, phone)) throw new D.HttpError(409, 'Este CPF já tem cadastro com outro WhatsApp. Fale com o atendente.');
    c.tokenHash = sha256(token); c.name = name;
  } else {
    c = { id: uid(), name, cpf, phone, tokenHash: sha256(token), consentAt: new Date().toISOString(), consentVersion: '2026-12-06-rascunho', createdAt: new Date().toISOString() };
    db.customers.push(c);
  }
  D.changed();
  json(res, 200, { token, customer: { name: c.name, phone: c.phone } });
});

on('GET', '/api/me', (req, res) => { const c = needCustomer(req); json(res, 200, { name: c.name, phone: c.phone }); });
on('GET', '/api/orders', (req, res) => {
  const c = needCustomer(req);
  json(res, 200, db.orders.filter((o) => o.customerId === c.id).slice(-20).reverse().map(D.viewForCustomer));
});
on('POST', '/api/orders', async (req, res) => {
  const c = needCustomer(req);
  if (limited('ord:' + c.id, 30, 3600000)) throw new D.HttpError(429, 'Muitos pedidos seguidos.');
  const b = await readJson(req);
  const o = D.createOrder(c, { items: b.items, channel: b.channel, pickupIso: b.pickupIso });
  json(res, 200, D.viewForCustomer(o));
});
on('GET', '/api/orders/:id', (req, res, p) => { const [, o] = myOrder(req, p.id); json(res, 200, D.viewForCustomer(o)); });

on('POST', '/api/orders/:id/pay', async (req, res, p) => {
  const [c, o] = myOrder(req, p.id);
  const b = await readJson(req);
  if (!['pix', 'cartao'].includes(b.method)) throw new D.HttpError(400, 'Escolha Pix ou cartão.');
  if (o.totalCents == null) throw new D.HttpError(409, 'Aguarde a pesagem para pagar.');
  try {
    const p0 = o.payment, vigente = b.method === 'pix' && p0.method === 'pix' && p0.pix && o.status !== 'EXPIRADO' && Date.parse(p0.expiresAt) > Date.now();
    if (!vigente) { // reaproveita o Pix ainda válido: evita cobrança duplicada ao recarregar a tela
      const extra = b.method === 'pix' ? await pay.preparePix(o, c) : await pay.prepareCard(o, c);
      D.startPayment(o, b.method, extra);
    }
  } catch (e) { if (e instanceof D.HttpError) throw e; if (e.status) throw new D.HttpError(e.status, e.message); console.error('[pagamento]', e.message); throw new D.HttpError(502, 'Não consegui gerar o pagamento agora. Tente de novo em instantes.'); }
  const view = D.viewForCustomer(o);
  if (view.payment.pix) view.payment.pix.qrSvg = await QRCode.toString(view.payment.pix.payload, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  json(res, 200, view);
});

on('PUT', '/api/orders/:id/receipt', async (req, res, p) => {
  const [c, o] = myOrder(req, p.id);
  if (limited('rec:' + c.id, 20, 3600000)) throw new D.HttpError(429, 'Muitos envios.');
  const mime = String(req.headers['content-type'] || '').split(';')[0];
  if (!wa.allowedMime(mime)) throw new D.HttpError(415, 'Envie uma foto (JPG, PNG) ou PDF do comprovante.');
  if (!['AGUARDANDO_PAGAMENTO', 'COMPROVANTE_ENVIADO', 'EXPIRADO'].includes(o.status)) throw new D.HttpError(409, 'Este pedido não aguarda comprovante.');
  const buf = await readBody(req, 8 * 1024 * 1024);
  const file = wa.saveReceiptFile(buf, mime);
  D.attachReceipt(o, { file, source: 'app', text: '', mime, buf });
  json(res, 200, D.viewForCustomer(o));
});
on('POST', '/api/orders/:id/receipt-sent', (req, res, p) => {
  // Cliente avisa que mandou o comprovante pelo WhatsApp (o arquivo chega pelo webhook).
  const [, o] = myOrder(req, p.id);
  if (['AGUARDANDO_PAGAMENTO', 'EXPIRADO'].includes(o.status)) { o.status = 'COMPROVANTE_ENVIADO'; o.history.push({ at: new Date().toISOString(), who: o.name, what: 'Disse que enviou o comprovante pelo WhatsApp' }); D.changed(); D.bus.emit('receipt', o, { source: 'aviso' }); }
  json(res, 200, D.viewForCustomer(o));
});
on('POST', '/api/orders/:id/cancel', (req, res, p) => {
  const [, o] = myOrder(req, p.id);
  if (!['AGUARDANDO_PESO', 'AGUARDANDO_PAGAMENTO', 'EXPIRADO'].includes(o.status)) throw new D.HttpError(409, 'Este pedido não pode mais ser cancelado por aqui. Fale com o atendente.');
  json(res, 200, D.viewForCustomer(D.cancelOrder(o, o.name, 'cliente')));
});
on('POST', '/api/orders/:id/demo-pay', (req, res, p) => {
  if (pay.mode() !== 'demo') throw new D.HttpError(404, 'Não encontrado.');
  const [, o] = myOrder(req, p.id);
  json(res, 200, D.viewForCustomer(D.confirmPayment(o, 'demo', 'demonstração')));
});

// Painel (TV): só primeiro nome + senha
on('GET', '/api/painel', (req, res) => {
  const hoje = db.counters.date;
  const first = (n) => String(n).split(' ')[0];
  const list = (st) => db.orders.filter((o) => o.status === st && o.senha).map((o) => ({ senha: o.senha, nome: first(o.name) }));
  json(res, 200, { prontos: list('PRONTO'), fila: list('PAGO'), hoje });
});

// ---------- tablet / staff ----------
on('POST', '/api/staff/login', async (req, res) => {
  if (limited('login:' + ip(req), 8, 600000)) throw new D.HttpError(429, 'Muitas tentativas. Espere alguns minutos.');
  const b = await readJson(req);
  const role = roleForPin(String(b.pin || ''));
  if (!role) throw new D.HttpError(401, 'PIN incorreto.');
  const secure = (req.headers['x-forwarded-proto'] || '') === 'https' || !!process.env.PUBLIC_URL?.startsWith('https');
  res.setHeader('Set-Cookie', `cc_staff=${makeStaffToken(role)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${secure ? '; Secure' : ''}`);
  json(res, 200, { role });
});
on('POST', '/api/staff/logout', (req, res) => { res.setHeader('Set-Cookie', 'cc_staff=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); json(res, 200, { ok: true }); });
on('GET', '/api/staff/me', (req, res) => { const s = staffFrom(req); json(res, 200, { role: s?.role || null }); });

on('GET', '/api/staff/orders', (req, res) => {
  needStaff(req);
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const vis = db.orders.filter((o) => D.ABERTOS.includes(o.status) || ['PAGO', 'PRONTO', 'EXPIRADO'].includes(o.status) || (o.updatedAt || o.createdAt).slice(0, 10) >= hoje);
  json(res, 200, { orders: vis.map(D.viewForStaff), inbox: db.inbox.slice(-30).reverse().map(({ id, from, text, mime, at, name, file }) => ({ id, from, text, mime, at, name, hasFile: !!file })), mode: pay.mode(), now: new Date().toISOString() });
});

const clients = new Set();
on('GET', '/api/staff/stream', (req, res) => {
  needStaff(req);
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
  res.write('retry: 3000\n\n');
  clients.add(res);
  req.on('close', () => clients.delete(res));
});
const push = (event) => { for (const r of clients) r.write(`event: ${event}\ndata: 1\n\n`); };
D.bus.on('change', () => push('change'));
D.bus.on('receipt', () => push('receipt'));
D.bus.on('paid', (o) => {
  push('paid');
  wa.notify(o.phone, `✅ Pagamento confirmado, ${o.name.split(' ')[0]}! Sua senha é *${o.senha}*. Acompanhe a fila na tela da loja e retire seu pedido${o.pickupBy ? ' até ' + new Date(o.pickupBy).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : ' no balcão'}. — ${db.settings.storeName}`, [o.name.split(' ')[0], o.senha]);
});
D.bus.on('ready', (o) => { push('ready'); wa.notify(o.phone, `🥩 ${o.name.split(' ')[0]}, seu pedido está pronto! Senha *${o.senha}*. Pode retirar no balcão.`, [o.name.split(' ')[0], o.senha]); });
setInterval(() => { for (const r of clients) r.write(': ping\n\n'); }, 25000).unref();

const staffAct = (name, fn) => on('POST', `/api/staff/orders/:id/${name}`, async (req, res, p) => {
  const s = needStaff(req);
  const o = anyOrder(p.id);
  const b = await readJson(req);
  const out = await fn(o, b, s);
  json(res, 200, D.viewForStaff(out || o));
});
staffAct('weigh', (o, b, s) => D.weighOrder(o, b.weights, s.role));
staffAct('ready', (o, b, s) => D.setStatus(o, 'PRONTO', s.role));
staffAct('delivered', (o, b, s) => D.setStatus(o, 'ENTREGUE', s.role));
staffAct('cancel', (o, b, s) => D.cancelOrder(o, s.role, s.role));
staffAct('confirm', (o, b, s) => {
  // Confirmação manual ("caiu na conta"): o vendedor precisa repetir o valor que viu no app do banco.
  if (pay.mode() === 'asaas' && s.role !== 'gerente') throw new D.HttpError(403, 'Com o Asaas ligado, só o banco confirma sozinho. Use "Conferir agora" ou chame o gerente.');
  if (Math.round(Number(b.valueSeenCents)) !== o.totalCents) throw new D.HttpError(400, `O valor digitado não confere com o pedido (${money(o.totalCents)}).`);
  return D.confirmPayment(o, 'vendedor', s.role, { note: String(b.note || '').slice(0, 200) });
});
staffAct('check', async (o, b, s) => {
  const r = await pay.fetchStatus(o).catch((e) => { throw new D.HttpError(502, e.message); });
  if (!r.paid) throw new D.HttpError(409, r.reason || 'O banco ainda não confirmou este pagamento.');
  return D.confirmPayment(o, 'banco', 'Asaas', { providerId: r.providerId });
});

on('GET', '/api/staff/receipts/:oid/:rid', (req, res, p) => {
  needStaff(req);
  const r = anyOrder(p.oid).payment.receipts.find((x) => x.id === p.rid);
  if (!r?.file) throw new D.HttpError(404, 'Sem arquivo.');
  send(res, 200, fs.readFileSync(path.join(DATA_DIR, 'receipts', path.basename(r.file))), { 'Content-Type': r.mime, 'Cache-Control': 'private, max-age=3600', 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff' });
});
on('GET', '/api/staff/inbox/:id/file', (req, res, p) => {
  needStaff(req);
  const m = db.inbox.find((x) => x.id === p.id);
  if (!m?.file) throw new D.HttpError(404, 'Sem arquivo.');
  send(res, 200, fs.readFileSync(path.join(DATA_DIR, 'receipts', path.basename(m.file))), { 'Content-Type': m.mime, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
});
on('POST', '/api/staff/inbox/:id/attach', async (req, res, p) => {
  needStaff(req);
  const b = await readJson(req);
  const m = db.inbox.find((x) => x.id === p.id), o = anyOrder(b.orderId);
  if (!m) throw new D.HttpError(404, 'Mensagem não encontrada.');
  if (m.file) D.attachReceipt(o, { file: m.file, source: 'whatsapp', text: m.text, mime: m.mime, buf: fs.readFileSync(path.join(DATA_DIR, 'receipts', path.basename(m.file))) });
  db.inbox.splice(db.inbox.indexOf(m), 1);
  D.changed();
  json(res, 200, D.viewForStaff(o));
});
on('POST', '/api/staff/inbox/:id/dismiss', (req, res, p) => {
  needStaff(req);
  const i = db.inbox.findIndex((x) => x.id === p.id);
  if (i >= 0) { db.inbox[i].dismissed = true; db.inbox.splice(i, 1); D.changed(); } // arquivo permanece em disco
  json(res, 200, { ok: true });
});
on('GET', '/api/staff/outbox', (req, res) => { needStaff(req); json(res, 200, db.outbox.slice(-30).reverse()); });

// ---------- gerente ----------
on('GET', '/api/admin/settings', (req, res) => { needStaff(req, 'gerente'); json(res, 200, { settings: db.settings, products: db.products, mode: pay.mode(), whatsappConfigured: wa.configured(), asaasConfigured: !!process.env.ASAAS_API_KEY }); });
on('PUT', '/api/admin/settings', async (req, res) => {
  needStaff(req, 'gerente');
  const b = await readJson(req), s = db.settings;
  const str = (k, max = 120) => { if (b[k] !== undefined) s[k] = String(b[k]).trim().slice(0, max); };
  ['storeName', 'tagline', 'welcome', 'pixName', 'pixCity', 'bankName'].forEach((k) => str(k));
  if (b.pixKey !== undefined) s.pixKey = String(b.pixKey).trim().slice(0, 77);
  if (b.whatsappStore !== undefined) s.whatsappStore = onlyDigits(b.whatsappStore).slice(0, 15);
  for (const k of ['openTime', 'closeTime', 'lastPickup']) if (b[k] !== undefined) { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(b[k])) throw new D.HttpError(400, 'Horário inválido (use HH:MM).'); s[k] = b[k]; }
  for (const [k, lo, hi] of [['prepMinutes', 0, 240], ['payWindowMinutes', 3, 60]]) if (b[k] !== undefined) { const n = Number(b[k]); if (!Number.isInteger(n) || n < lo || n > hi) throw new D.HttpError(400, `${k} fora do limite.`); s[k] = n; }
  if (b.onlineEnabled !== undefined) s.onlineEnabled = !!b.onlineEnabled;
  D.changed();
  json(res, 200, s);
});
const prodFrom = (b, base = {}) => {
  const p = { ...base };
  if (b.name !== undefined) p.name = String(b.name).trim().slice(0, 80);
  if (b.category !== undefined) p.category = String(b.category).trim().slice(0, 40) || 'Outros';
  if (b.kind !== undefined) { if (!['unit', 'peso'].includes(b.kind)) throw new D.HttpError(400, 'Tipo inválido.'); p.kind = b.kind; }
  if (b.price !== undefined) { const n = Math.round(Number(b.price)); if (!(n > 0 && n < 10_000_000)) throw new D.HttpError(400, 'Preço inválido.'); p.price = n; }
  if (b.note !== undefined) p.note = String(b.note).slice(0, 120);
  for (const k of ['available', 'online']) if (b[k] !== undefined) p[k] = !!b[k];
  if (!p.name) throw new D.HttpError(400, 'Dê um nome ao produto.');
  return p;
};
on('POST', '/api/admin/products', async (req, res) => {
  needStaff(req, 'gerente');
  const p = prodFrom(await readJson(req), { id: uid().slice(0, 8), available: true, online: true, kind: 'unit', category: 'Outros', note: '' });
  if (!p.price) throw new D.HttpError(400, 'Informe o preço.');
  db.products.push(p); D.changed(); json(res, 200, p);
});
on('PUT', '/api/admin/products/:id', async (req, res, q) => {
  needStaff(req, 'gerente');
  const i = db.products.findIndex((x) => x.id === q.id);
  if (i < 0) throw new D.HttpError(404, 'Produto não encontrado.');
  db.products[i] = prodFrom(await readJson(req), db.products[i]); D.changed(); json(res, 200, db.products[i]);
});
on('GET', '/api/admin/report', (req, res) => {
  needStaff(req, 'gerente');
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const pagos = db.orders.filter((o) => o.payment.confirmedAt && new Date(Date.parse(o.payment.confirmedAt) - 3 * 3600000).toISOString().slice(0, 10) === hoje && o.status !== 'CANCELADO');
  const por = {};
  for (const o of pagos) { const k = `${o.payment.method}/${o.payment.confirmedBy}`; por[k] = (por[k] || 0) + o.totalCents; }
  json(res, 200, { pedidosPagos: pagos.length, totalCents: pagos.reduce((a, o) => a + o.totalCents, 0), porForma: por, alertas: db.orders.filter((o) => o.payment.flags.length && ['AGUARDANDO_PAGAMENTO', 'COMPROVANTE_ENVIADO', 'PAGO', 'EXPIRADO'].includes(o.status)).length });
});

// ---------- QR / cartaz ----------
on('GET', '/qr.svg', async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const alvo = u.searchParams.get('p');
  const prod = alvo && db.products.find((x) => x.id === alvo);
  const url = u.searchParams.get('modo') === 'site' ? baseUrl(req) + '/' + (prod ? `?p=${prod.id}` : '') : waLink(db.settings.whatsappStore, prod);
  send(res, 200, await QRCode.toString(url, { type: 'svg', margin: 2, errorCorrectionLevel: 'H', width: 600 }), { 'Content-Type': 'image/svg+xml' });
});
on('GET', '/cartaz', async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const prod = db.products.find((x) => x.id === u.searchParams.get('p'));
  const site = u.searchParams.get('modo') === 'site';
  const url = site ? baseUrl(req) + '/' + (prod ? `?p=${prod.id}` : '') : waLink(db.settings.whatsappStore, prod);
  const svg = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'H' });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  send(res, 200, posterHtml({ svg, url: site ? url : `WhatsApp ${fmtTel(db.settings.whatsappStore)}`, modo: site ? 'site' : 'whatsapp', titulo: prod ? prod.name : 'Pague pelo celular', sub: prod ? `${prod.kind === 'peso' ? money(prod.price) + ' por kg · valor final após pesar' : money(prod.price)}` : 'e retire pela senha — sem fila no caixa', esc, loja: db.settings.storeName }), { 'Content-Type': 'text/html; charset=utf-8' });
});
export function posterHtml({ svg, url, titulo, sub, esc, loja, modo = 'whatsapp' }) {
  const passos = modo === 'whatsapp'
    ? '<li><b>1</b> Aponte a câmera do celular para o QR Code</li><li><b>2</b> Abre o WhatsApp: toque em <b>Enviar</b></li><li><b>3</b> Toque no link que chegar, escolha e <b>pague</b> (Pix ou cartão)</li><li><b>4</b> Receba sua <b>senha</b> e retire no balcão</li>'
    : '<li><b>1</b> Aponte a câmera do celular para o QR Code</li><li><b>2</b> Escolha o item e pague com Pix ou cartão</li><li><b>3</b> Receba sua <b>senha</b> e retire no balcão</li>';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Cartaz — ${esc(loja)}</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/cartaz.css"></head><body>
<main class="poster"><img class="logo" src="/assets/logo.png" alt="${esc(loja)}"><h1>${esc(titulo)}</h1><p class="sub">${esc(sub)}</p>
<div class="qr">${svg}</div><ol class="steps">${passos}</ol>
<p class="aviso">⚠️ Pague na hora. <b>Pix agendado não vale</b> — o pedido só é liberado quando o banco confirma.</p><p class="url">${esc(url)}</p><p class="by">Tecnologia WMundi</p></main>
<button class="noprint" id="imprimir">Imprimir</button><script src="/js/print.js"></script></body></html>`;
}

// ---------- webhooks ----------
on('GET', '/api/webhooks/whatsapp', (req, res) => {
  const q = Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  const ch = wa.verifyHandshake(q);
  ch ? send(res, 200, ch, { 'Content-Type': 'text/plain' }) : send(res, 403, 'forbidden');
});
on('POST', '/api/webhooks/whatsapp', async (req, res) => {
  const raw = await readBody(req, 2_000_000);
  if (!wa.verifySignature(raw, req.headers['x-hub-signature-256'])) return send(res, 401, 'assinatura inválida');
  send(res, 200, 'ok'); // responde rápido; Meta reenvia se demorar
  wa.handleInbound(JSON.parse(raw.toString('utf8'))).catch((e) => console.error('[whatsapp]', e.message));
});
on('POST', '/api/webhooks/asaas', async (req, res) => {
  if (!pay.webhookAuthorized(req.headers['asaas-access-token'])) return send(res, 401, 'token inválido');
  const b = await readJson(req);
  const pg = b.payment;
  if (['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED'].includes(b.event) && pg) {
    const o = db.orders.find((x) => x.id === pg.externalReference || x.payment.providerIds.includes(pg.id));
    if (o) {
      if (Math.round(Number(pg.value) * 100) !== o.totalCents) { o.payment.flags.push('valor_diferente'); o.history.push({ at: new Date().toISOString(), who: 'Asaas', what: `Valor recebido ${pg.value} difere do pedido` }); D.changed(); }
      else D.confirmPayment(o, 'banco', 'Asaas', { providerId: pg.id });
    }
  }
  json(res, 200, { received: true });
});

// ---------- arquivos estáticos ----------
const PAGES = { '/': 'index.html', '/tablet': 'tablet.html', '/admin': 'admin.html', '/painel': 'painel.html' };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };
function serveStatic(req, res, pathname) {
  const rel = PAGES[pathname] || decodeURIComponent(pathname).replace(/^\/+/, '');
  const file = path.resolve(WEB, rel);
  if (!file.startsWith(WEB + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, 'Não encontrado', { 'Content-Type': 'text/plain; charset=utf-8' });
  const ext = path.extname(file);
  send(res, 200, fs.readFileSync(file), { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300' });
}

const SEC = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=(self)',
};

export const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SEC)) res.setHeader(k, v);
  const pathname = new URL(req.url, 'http://x').pathname;
  try {
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = r.re.exec(pathname);
      if (m) return await r.handler(req, res, m.groups || {});
    }
    if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res, pathname);
    send(res, 405, 'Método não permitido');
  } catch (e) {
    if (e instanceof D.HttpError) return json(res, e.status, { error: e.message });
    console.error('[erro]', e);
    json(res, 500, { error: 'Algo deu errado. Tente de novo.' });
  }
});

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  setInterval(() => D.sweepExpired(), 30000).unref();
  server.listen(PORT, () => {
    console.log(`Central Carnes — pedidos  http://localhost:${PORT}   (modo de pagamento: ${pay.mode()})`);
    if (secrets.novos.length) console.log(`PINs gerados e guardados em ${DATA_DIR}/secrets.json (atendente: ${secrets.staffPin} · gerente: ${secrets.adminPin}). Defina STAFF_PIN e ADMIN_PIN no servidor para trocar.`);
    if (pay.mode() === 'demo') console.log('⚠ MODO DEMONSTRAÇÃO: o botão "Simular pagamento" está ativo. Em produção use PAYMENT_MODE=chave ou asaas.');
  });
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { flush(); process.exit(0); });
}
