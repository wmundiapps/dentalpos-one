// Formas de pagamento. Três modos (variável PAYMENT_MODE):
//  demo  — Pix pela chave + botão "Simular pagamento" (para mostrar o sistema; não use em produção)
//  chave — Pix pela chave do estabelecimento; o vendedor confere no app do banco e toca "Caiu na conta"
//  asaas — cobrança Pix/cartão pelo Asaas; o banco avisa sozinho (webhook) e o pedido aparece como PAGO na hora
import { db } from './store.mjs';
import { buildPixPayload } from './pix.mjs';
import { brParts, safeEqual } from './util.mjs';

export const mode = () => (process.env.PAYMENT_MODE || 'demo').toLowerCase();
const base = () => process.env.ASAAS_BASE || (process.env.ASAAS_SANDBOX === '1' ? 'https://api-sandbox.asaas.com/v3' : 'https://api.asaas.com/v3');

async function asaas(path, init = {}) {
  const key = process.env.ASAAS_API_KEY;
  if (!key) throw new Error('ASAAS_API_KEY não configurada no servidor');
  const r = await fetch(base() + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', access_token: key, 'User-Agent': 'CentralCarnes-WMundi/1.0', ...(init.headers || {}) },
    signal: AbortSignal.timeout(15000),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Asaas ${r.status}: ${body?.errors?.[0]?.description || 'erro'}`);
  return body;
}

async function asaasCustomer(customer) {
  if (customer.asaasId) return customer.asaasId;
  const found = await asaas(`/customers?cpfCnpj=${customer.cpf}&limit=1`);
  let id = found?.data?.[0]?.id;
  if (!id) {
    const c = await asaas('/customers', { method: 'POST', body: JSON.stringify({ name: customer.name, cpfCnpj: customer.cpf, mobilePhone: customer.phone.slice(2), externalReference: customer.id, notificationDisabled: true }) });
    id = c.id;
  }
  customer.asaasId = id;
  return id;
}

async function asaasCharge(order, customer, billingType) {
  const customerId = await asaasCustomer(customer);
  return asaas('/payments', {
    method: 'POST',
    body: JSON.stringify({
      customer: customerId, billingType, value: order.totalCents / 100, dueDate: brParts().date,
      description: `${db.settings.storeName} — pedido #${order.code}`, externalReference: order.id,
    }),
  });
}

/** Pix: devolve o "copia e cola" e o que guardar no pedido. */
export async function preparePix(order, customer) {
  const s = db.settings;
  if (mode() === 'asaas') {
    const pay = await asaasCharge(order, customer, 'PIX');
    const qr = await asaas(`/payments/${pay.id}/pixQrCode`);
    return { providerIds: [...order.payment.providerIds, pay.id], pix: { payload: qr.payload, txid: pay.id, dynamic: true, bankExpires: qr.expirationDate || null } };
  }
  const txid = `CC${order.code}`;
  return { pix: { payload: buildPixPayload({ key: s.pixKey, name: s.pixName, city: s.pixCity, amountCents: order.totalCents, txid, description: `Pedido ${order.code}` }), txid, dynamic: false } };
}

/** Cartão: página segura do Asaas (o cartão nunca passa por este sistema). */
export async function prepareCard(order, customer) {
  if (mode() === 'demo') return { checkoutUrl: null };
  if (mode() !== 'asaas') throw Object.assign(new Error('Cartão fica disponível quando o Asaas estiver ligado.'), { status: 400 });
  const pay = await asaasCharge(order, customer, 'CREDIT_CARD');
  return { providerIds: [...order.payment.providerIds, pay.id], checkoutUrl: pay.invoiceUrl };
}

/** Consulta direta ao Asaas (botão "Conferir agora" do tablet). */
export async function fetchStatus(order) {
  if (mode() !== 'asaas') return { paid: false, reason: 'Conferência automática só existe no modo Asaas.' };
  for (const id of order.payment.providerIds) {
    const p = await asaas(`/payments/${id}`);
    if (['RECEIVED', 'CONFIRMED'].includes(p.status)) return { paid: true, providerId: id, value: p.value };
  }
  return { paid: false };
}

export function webhookAuthorized(headerToken) {
  const expected = process.env.ASAAS_WEBHOOK_TOKEN;
  return !!expected && !!headerToken && safeEqual(headerToken, expected);
}
