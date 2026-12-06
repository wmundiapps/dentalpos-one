// WhatsApp Business Platform (Cloud API da Meta): recebe comprovantes e envia a senha.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db, DATA_DIR } from './store.mjs';
import { uid, normalizePhone, safeEqual, samePhone } from './util.mjs';
import { attachReceipt, matchOrderForMessage, changed } from './domain.mjs';
import { pedidoDoTexto } from './qr.mjs';

const GRAPH = 'https://graph.facebook.com/v21.0';
export const configured = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
const MAX = 8 * 1024 * 1024;
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
export const allowedMime = (m) => m in EXT;

export function verifyHandshake(q) {
  const ok = q['hub.mode'] === 'subscribe' && process.env.WHATSAPP_VERIFY_TOKEN && safeEqual(q['hub.verify_token'] || '', process.env.WHATSAPP_VERIFY_TOKEN);
  return ok ? q['hub.challenge'] : null;
}

export function verifySignature(raw, header) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex');
  return !!header && safeEqual(header, expected);
}

const outLog = (e) => { db.outbox.push({ at: new Date().toISOString(), ...e }); if (db.outbox.length > 80) db.outbox.splice(0, db.outbox.length - 80); changed(); };

async function graph(pathname, body) {
  const r = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/${pathname}`, {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', ...body }), signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`WhatsApp ${r.status}`);
}

const janelaAberta = (phone) => { const c = db.customers.find((x) => samePhone(x.phone, phone)); return !!c?.lastInboundAt && Date.now() - Date.parse(c.lastInboundAt) < 23.5 * 3600000; };

/** Texto livre só funciona até 24 h depois que o cliente escreveu; fora disso usa o modelo aprovado. */
export async function notify(phone, text, templateParams) {
  const to = normalizePhone(phone);
  if (!to) return;
  if (!configured()) return outLog({ to, text, via: 'simulado (WhatsApp não configurado)' });
  try {
    if (janelaAberta(to)) { await graph('messages', { to, type: 'text', text: { body: text } }); return outLog({ to, text, via: 'texto' }); }
    const tpl = process.env.WHATSAPP_TEMPLATE_SENHA;
    if (tpl && templateParams) {
      await graph('messages', { to, type: 'template', template: { name: tpl, language: { code: 'pt_BR' }, components: [{ type: 'body', parameters: templateParams.map((t) => ({ type: 'text', text: String(t) })) }] } });
      return outLog({ to, text, via: 'modelo' });
    }
    outLog({ to, text, via: 'NÃO ENVIADO — janela de 24 h fechada e sem modelo configurado' });
  } catch (e) { outLog({ to, text, via: 'ERRO: ' + e.message }); }
}

async function download(mediaId) {
  const meta = await (await fetch(`${GRAPH}/${encodeURIComponent(mediaId)}`, { headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` }, signal: AbortSignal.timeout(15000) })).json();
  if (!meta.url) throw new Error('mídia sem URL');
  const u = new URL(meta.url);
  if (!/(\.|^)(fbcdn\.net|facebook\.com|whatsapp\.net|whatsapp\.com|lookaside\.fbsbx\.com)$/.test(u.hostname)) throw new Error('host de mídia inesperado');
  const r = await fetch(meta.url, { headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` }, signal: AbortSignal.timeout(30000) });
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > MAX) throw new Error('arquivo grande demais');
  return { buf, mime: (meta.mime_type || r.headers.get('content-type') || '').split(';')[0] };
}

export function saveReceiptFile(buf, mime) {
  const name = `${uid()}.${EXT[mime]}`;
  fs.writeFileSync(path.join(DATA_DIR, 'receipts', name), buf, { mode: 0o600 });
  return name;
}

export async function handleInbound(body) {
  for (const entry of body?.entry || []) for (const ch of entry.changes || []) {
    for (const m of ch.value?.messages || []) {
      if (db.seenMessages.includes(m.id)) continue;
      db.seenMessages.push(m.id); if (db.seenMessages.length > 500) db.seenMessages.shift();
      const from = m.from;
      const cust = db.customers.find((c) => samePhone(c.phone, from));
      if (cust) cust.lastInboundAt = new Date().toISOString();
      const media = m.image || m.document;
      const pedido = !media && pedidoDoTexto(m.text?.body);
      if (pedido) { // QR do cartaz: o cliente mandou "Quero fazer meu pedido" → devolve o link da tela de pedido
        const prod = pedido.item && db.products.find((x) => x.id === pedido.item && x.available);
        const base = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
        await notify(from, base
          ? `Olá! 👋 Aqui é a ${db.settings.storeName}. Toque no link para ${prod ? `pagar *${prod.name}*` : 'escolher e pagar seu pedido'} pelo celular e retirar pela senha, sem fila no caixa:\n${base}/${prod ? `?p=${prod.id}` : ''}`
          : '⚠ Link do sistema não configurado (PUBLIC_URL). Avise o gerente.');
        continue;
      }
      const text = m.text?.body || media?.caption || '';
      const order = matchOrderForMessage(from, text);
      try {
        if (media) {
          const { buf, mime } = await download(media.id);
          if (!allowedMime(mime)) throw new Error('tipo de arquivo não aceito');
          const file = saveReceiptFile(buf, mime);
          if (order) {
            attachReceipt(order, { file, source: 'whatsapp', text, mime, buf });
            await notify(from, `Recebemos seu comprovante do pedido #${order.code}. Estamos conferindo com o banco — assim que cair, sua senha chega aqui. ✅`);
            if (order.payment.flags.includes('pix_agendado_suspeito')) await notify(from, 'Atenção: parece que o Pix foi AGENDADO. Pix agendado só cai na data marcada e não vale agora. Cancele o agendamento e pague novamente, na hora.');
          } else {
            db.inbox.push({ id: uid(), from, text, file, mime, at: new Date().toISOString(), name: cust?.name || null });
            changed();
          }
        } else if (text) {
          if (order) { order.history.push({ at: new Date().toISOString(), who: order.name, what: `WhatsApp: ${text.slice(0, 120)}` }); }
          db.inbox.push({ id: uid(), from, text, file: null, mime: null, at: new Date().toISOString(), name: cust?.name || null, orderId: order?.id || null });
          changed();
        }
      } catch (e) { console.error('[whatsapp] falha ao processar mensagem:', e.message); db.inbox.push({ id: uid(), from, text: `(falha ao baixar o anexo: ${e.message}) ${text}`, file: null, mime: null, at: new Date().toISOString() }); changed(); }
    }
  }
}
