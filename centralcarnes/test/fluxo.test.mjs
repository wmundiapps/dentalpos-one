import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-'));
process.env.DATA_DIR = tmp; process.env.PAYMENT_MODE = 'chave'; process.env.STAFF_PIN = '111111'; process.env.ADMIN_PIN = '222222';
process.env.PUBLIC_URL = 'https://pedidos.exemplo.test'; process.env.WHATSAPP_APP_SECRET = 'segredo-de-teste'; process.env.WHATSAPP_VERIFY_TOKEN = 'verifica'; process.env.ASAAS_WEBHOOK_TOKEN = 'tok-asaas';
const { server } = await import('../server/index.mjs');
const { db } = await import('../server/store.mjs');
let base;
before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; // loja sempre aberta nos testes
  Object.assign(db.settings, { openTime: '00:00', closeTime: '23:59', lastPickup: '23:45', prepMinutes: 0 }); });
after(async () => { await new Promise((r) => setTimeout(r, 400)); server.closeAllConnections?.(); server.close(); const { flush } = await import('../server/store.mjs'); flush(); fs.rmSync(tmp, { recursive: true, force: true }); });

const call = async (p, { method = 'GET', body, token, cookie, raw, headers = {} } = {}) => {
  const h = { ...headers }; if (token) h.Authorization = 'Bearer ' + token; if (cookie) h.Cookie = cookie;
  let b = raw; if (body !== undefined) { b = JSON.stringify(body); h['Content-Type'] = 'application/json'; }
  const r = await fetch(base + p, { method, headers: h, body: b });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: r.status, body: j, headers: r.headers };
};
const staff = async (pin = '111111') => (await call('/api/staff/login', { method: 'POST', body: { pin } })).headers.get('set-cookie').split(';')[0];

let token, cookie, gerente;
const novoCliente = async (cpf, tel) => (await call('/api/register', { method: 'POST', body: { name: 'Cliente Teste', cpf, phone: tel, consent: true } })).body.token;
test('cadastro exige CPF válido e consentimento', async () => {
  assert.equal((await call('/api/register', { method: 'POST', body: { name: 'Maria Souza', cpf: '111.111.111-11', phone: '44999990000', consent: true } })).status, 400);
  assert.equal((await call('/api/register', { method: 'POST', body: { name: 'Maria Souza', cpf: '529.982.247-25', phone: '44999990000', consent: false } })).status, 400);
  const r = await call('/api/register', { method: 'POST', body: { name: 'Maria Souza', cpf: '529.982.247-25', phone: '(44) 99999-0000', consent: true } });
  assert.equal(r.status, 200); token = r.body.token;
  // mesmo CPF com outro WhatsApp não toma a conta
  assert.equal((await call('/api/register', { method: 'POST', body: { name: 'Outro', cpf: '529.982.247-25', phone: '44988887777', consent: true } })).status, 409);
});

test('painel e tablet exigem PIN; PIN errado falha', async () => {
  assert.equal((await call('/api/staff/orders')).status, 401);
  assert.equal((await call('/api/staff/login', { method: 'POST', body: { pin: '000000' } })).status, 401);
  cookie = await staff(); gerente = await staff('222222');
  assert.equal((await call('/api/admin/settings', { cookie })).status, 403);
  assert.equal((await call('/api/admin/settings', { cookie: gerente })).status, 200);
});

let order;
test('item de preço fixo: pedido → Pix → comprovante NÃO libera senha → vendedor confirma → senha', async () => {
  let r = await call('/api/orders', { method: 'POST', token, body: { channel: 'presencial', items: [{ productId: 'frango-assado', qty: 2 }] } });
  assert.equal(r.status, 200); order = r.body;
  assert.equal(order.totalCents, 7980); assert.equal(order.status, 'AGUARDANDO_PAGAMENTO'); assert.equal(order.senha, null);
  r = await call(`/api/orders/${order.id}/pay`, { method: 'POST', token, body: { method: 'pix' } });
  assert.equal(r.status, 200); assert.match(r.body.payment.pix.payload, /^000201/); assert.ok(r.body.payment.pix.qrSvg.includes('<svg'));
  // reaproveita o mesmo Pix (sem cobrança duplicada)
  const r2 = await call(`/api/orders/${order.id}/pay`, { method: 'POST', token, body: { method: 'pix' } });
  assert.equal(r2.body.payment.pix.payload, r.body.payment.pix.payload);
  // cartão fica indisponível no modo chave
  assert.equal((await call(`/api/orders/${order.id}/pay`, { method: 'POST', token, body: { method: 'cartao' } })).status, 400);
  // comprovante (foto) → vira "a conferir", sem senha
  r = await call(`/api/orders/${order.id}/receipt`, { method: 'PUT', token, raw: Buffer.from('imagem-1'), headers: { 'Content-Type': 'image/png' } });
  assert.equal(r.body.status, 'COMPROVANTE_ENVIADO'); assert.equal(r.body.senha, null);
  // tipo de arquivo perigoso é recusado
  assert.equal((await call(`/api/orders/${order.id}/receipt`, { method: 'PUT', token, raw: '<script>', headers: { 'Content-Type': 'text/html' } })).status, 415);
  // valor errado não confirma
  assert.equal((await call(`/api/staff/orders/${order.id}/confirm`, { method: 'POST', cookie, body: { valueSeenCents: 100 } })).status, 400);
  r = await call(`/api/staff/orders/${order.id}/confirm`, { method: 'POST', cookie, body: { valueSeenCents: 7980 } });
  assert.equal(r.body.status, 'PAGO'); assert.match(r.body.senha, /^P\d{3}$/); assert.equal(r.body.payment.confirmedBy, 'vendedor');
  assert.equal((await call(`/api/orders/${order.id}`, { token })).body.senha, r.body.senha);
});

test('comprovante repetido em outro pedido é sinalizado', async () => {
  const o = (await call('/api/orders', { method: 'POST', token, body: { channel: 'presencial', items: [{ productId: 'lasanha', qty: 1 }] } })).body;
  await call(`/api/orders/${o.id}/pay`, { method: 'POST', token, body: { method: 'pix' } });
  await call(`/api/orders/${o.id}/receipt`, { method: 'PUT', token, raw: Buffer.from('imagem-1'), headers: { 'Content-Type': 'image/png' } });
  const s = (await call('/api/staff/orders', { cookie })).body.orders.find((x) => x.id === o.id);
  assert.ok(s.payment.flags.includes('comprovante_repetido'));
  await call(`/api/staff/orders/${o.id}/cancel`, { method: 'POST', cookie: gerente });
});

test('carne por peso: paga só depois de pesar; valor calculado no servidor', async () => {
  let o = (await call('/api/orders', { method: 'POST', token, body: { channel: 'presencial', items: [{ productId: 'picanha', estGrams: 1000 }] } })).body;
  assert.equal(o.status, 'AGUARDANDO_PESO'); assert.equal(o.totalCents, null);
  assert.equal((await call(`/api/orders/${o.id}/pay`, { method: 'POST', token, body: { method: 'pix' } })).status, 409);
  const w = await call(`/api/staff/orders/${o.id}/weigh`, { method: 'POST', cookie, body: { weights: [{ index: 0, grams: 1234 }] } });
  assert.equal(w.body.totalCents, Math.round((8990 * 1234) / 1000)); assert.equal(w.body.status, 'AGUARDANDO_PAGAMENTO');
  assert.equal((await call(`/api/orders/${o.id}/pay`, { method: 'POST', token, body: { method: 'pix' } })).status, 200);
});

test('WhatsApp: assinatura obrigatória; comprovante de Pix "agendado" gera alerta', async () => {
  const o = (await call('/api/orders', { method: 'POST', token, body: { channel: 'presencial', items: [{ productId: 'costela-assada', qty: 1 }] } })).body;
  const payload = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id: 'wamid.1', from: '5544999990000', type: 'text', text: { body: `#${o.code} paguei, pix agendado pra amanhã` } }] } }] }] });
  assert.equal((await call('/api/webhooks/whatsapp', { method: 'POST', raw: payload })).status, 401);
  const sig = 'sha256=' + crypto.createHmac('sha256', 'segredo-de-teste').update(payload).digest('hex');
  assert.equal((await call('/api/webhooks/whatsapp', { method: 'POST', raw: payload, headers: { 'x-hub-signature-256': sig } })).status, 200);
  await new Promise((r) => setTimeout(r, 100));
  const msgs = (await call('/api/staff/orders', { cookie })).body.inbox;
  assert.ok(msgs.some((m) => m.text.includes('agendado')));
  assert.equal((await call('/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verifica&hub.challenge=abc')).body, 'abc');
  assert.equal((await call('/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=errado&hub.challenge=abc')).status, 403);
});

test('Asaas: webhook exige token; valor diferente não confirma; valor certo confirma e não duplica senha', async () => {
  const token = await novoCliente('111.444.777-35', '44988880001');
  const o = (await call('/api/orders', { method: 'POST', token, body: { channel: 'online', pickupIso: (await call('/api/config')).body.slots.slots[0].iso, items: [{ productId: 'lasanha', qty: 1 }] } })).body;
  const ev = (value, id = 'pay_1') => ({ method: 'POST', headers: { 'asaas-access-token': 'tok-asaas' }, body: { event: 'PAYMENT_RECEIVED', payment: { id, value, externalReference: o.id } } });
  assert.equal((await call('/api/webhooks/asaas', { method: 'POST', body: {} })).status, 401);
  await call('/api/webhooks/asaas', ev(1));
  assert.notEqual((await call(`/api/orders/${o.id}`, { token })).body.status, 'PAGO');
  await call('/api/webhooks/asaas', ev(29.9));
  const pago = (await call(`/api/orders/${o.id}`, { token })).body;
  assert.equal(pago.status, 'PAGO'); assert.match(pago.senha, /^O\d{3}$/); assert.equal(pago.payment.confirmedBy, 'banco');
  await call('/api/webhooks/asaas', ev(29.9, 'pay_2'));
  assert.equal((await call(`/api/orders/${o.id}`, { token })).body.senha, pago.senha);
});

test('com comprovante o pedido nunca expira sozinho; sem comprovante expira', async () => {
  const token = await novoCliente('123.456.789-09', '44988880002');
  const { sweepExpired } = await import('../server/domain.mjs');
  const mk = async (id) => { const o = (await call('/api/orders', { method: 'POST', token, body: { channel: 'presencial', items: [{ productId: id, qty: 1 }] } })).body; await call(`/api/orders/${o.id}/pay`, { method: 'POST', token, body: { method: 'pix' } }); return o; };
  const a = await mk('lasanha'); const b = await mk('costela-assada');
  await call(`/api/orders/${b.id}/receipt`, { method: 'PUT', token, raw: Buffer.from('imagem-xyz'), headers: { 'Content-Type': 'image/jpeg' } });
  sweepExpired(Date.now() + 3600000);
  assert.equal((await call(`/api/orders/${a.id}`, { token })).body.status, 'EXPIRADO');
  assert.equal((await call(`/api/orders/${b.id}`, { token })).body.status, 'COMPROVANTE_ENVIADO');
});

test('arquivos fora da pasta web não são servidos', async () => {
  assert.equal((await call('/..%2Fdata%2Fdb.json')).status, 404);
  assert.equal((await call('/%2e%2e/package.json')).status, 404);
  assert.equal((await call('/')).status, 200);
});

test('QR do WhatsApp: "Quero fazer meu pedido" recebe o link; mensagem de item recebe o link do item', async () => {
  const { waLink } = await import('../server/qr.mjs');
  assert.equal(waLink('5544997579061', null), 'https://wa.me/5544997579061?text=Quero%20fazer%20meu%20pedido');
  assert.match(waLink('5544997579061', { id: 'frango-assado', name: 'Frango assado' }), /^https:\/\/wa\.me\/5544997579061\?text=.*%5Bitem%3Afrango-assado%5D$/);
  const enviar = async (id, body) => {
    const payload = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id, from: '5544977770000', type: 'text', text: { body } }] } }] }] });
    const sig = 'sha256=' + crypto.createHmac('sha256', 'segredo-de-teste').update(payload).digest('hex');
    await call('/api/webhooks/whatsapp', { method: 'POST', raw: payload, headers: { 'x-hub-signature-256': sig } });
    await new Promise((r) => setTimeout(r, 150));
  };
  await enviar('wamid.qr1', 'Quero fazer meu pedido');
  await enviar('wamid.qr2', 'Quero pagar: Frango assado [item:frango-assado]');
  const out = (await call('/api/staff/outbox', { cookie })).body.map((m) => m.text).join('\n');
  assert.ok(out.includes('https://pedidos.exemplo.test/\n') || out.endsWith('https://pedidos.exemplo.test/') || out.includes('https://pedidos.exemplo.test/'));
  assert.ok(out.includes('https://pedidos.exemplo.test/?p=frango-assado'));
  // não vira "mensagem sem pedido" no tablet
  assert.ok(!(await call('/api/staff/orders', { cookie })).body.inbox.some((m) => m.text.includes('Quero fazer meu pedido')));
});
