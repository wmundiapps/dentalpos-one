import { describe, expect, it } from 'vitest';
import { registerBusiness, registerConsumer } from '@/lib/services/accounts';
import { cancelSubscription, handleCardPayment, runBilling, startCardSubscription } from '@/lib/services/billing';
import { asaasProvider, type PaymentProvider } from '@/lib/payments';
import { one, q } from '@/lib/db';
import { genCNPJ, genCPF } from './helpers';

const T0 = new Date('2026-11-02T15:00:00Z');
const calls: any[] = [];
const fake: PaymentProvider = {
  name: 'asaas',
  async createCharge() { return { provider: 'asaas', ref: null, url: null }; },
  async createSubscription(req) { calls.push(['create', req]); return { provider: 'asaas', ref: 'sub_' + calls.length, url: 'https://pay.test/x' }; },
  async cancelSubscription(ref) { calls.push(['cancel', ref]); },
};

describe('cobrança recorrente no cartão', () => {
  it('liga o cartão da loja, baixa o pagamento pelo webhook e não duplica a mensalidade', async () => {
    const b = await registerBusiness({ name: 'Dono C', email: 'dono-cartao@t.com', phone: '44988880000', password: 'Senha#2026ok', city: 'Maringá', state: 'PR', businessName: 'Loja Cartão', cnpj: genCNPJ(901), category: 'Alimentação', cashbackKind: 'percent', cashbackValue: 500, acceptAds: true }, T0);
    const r = await startCardSubscription({ businessId: b.businessId }, T0, fake);
    expect(r.url).toBe('https://pay.test/x');
    const req = calls.find((c) => c[0] === 'create')[1];
    expect(req.cycle).toBe('MONTHLY');
    expect(req.amountCents).toBe(4990);
    expect(req.nextDueDate >= '2026-12-01').toBe(true);
    expect(req.nextDueDate.endsWith('-01')).toBe(true);
    await expect(startCardSubscription({ businessId: b.businessId }, T0, fake)).rejects.toThrow('já está ligado');
    const s = await one<any>('select card_sub_ref, card_status from subscriptions where business_id=$1', [b.businessId]);
    expect(s.card_status).toBe('pending');
    // pagamento confirmado: cria a fatura paga uma única vez
    const pay = { id: 'pay_1', subscription: s.card_sub_ref, value: 49.9 };
    const a = await handleCardPayment('asaas', 'PAYMENT_CONFIRMED', pay, T0);
    const a2 = await handleCardPayment('asaas', 'PAYMENT_RECEIVED', pay, T0);
    expect(a?.invoiceId).toBe(a2?.invoiceId);
    const inv = await q<any>(`select status, amount_cents from invoices where business_id=$1`, [b.businessId]);
    expect(inv.length).toBe(1);
    expect(inv[0].status).toBe('paid');
    expect(Number(inv[0].amount_cents)).toBe(4990);
    expect((await one<any>('select card_status from subscriptions where business_id=$1', [b.businessId])).card_status).toBe('active');
    // o robô de cobrança não emite a mensalidade de novo para quem está no cartão
    const before = await q(`select id from invoices where business_id=$1 and status='pending'`, [b.businessId]);
    await runBilling(new Date('2027-03-02T12:00:00Z'), fake);
    const after = await q(`select id from invoices where business_id=$1 and status='pending'`, [b.businessId]);
    expect(after.length).toBe(before.length);
    // falha do cartão marca pendência; cancelar cancela no provedor
    await handleCardPayment('asaas', 'PAYMENT_OVERDUE', { id: 'pay_2', subscription: s.card_sub_ref }, T0);
    expect((await one<any>('select card_status from subscriptions where business_id=$1', [b.businessId])).card_status).toBe('failed');
    await cancelSubscription({ businessId: b.businessId }, T0, fake);
    expect(calls.some((c) => c[0] === 'cancel')).toBe(true);
    expect((await one<any>('select card_status from subscriptions where business_id=$1', [b.businessId])).card_status).toBe('canceled');
  });

  it('Premium no cartão credita 1 ano ao pagar', async () => {
    const c = await registerConsumer({ name: 'Cli Cartão', email: 'cli-cartao@t.com', phone: '44991113333', password: 'Senha#2026ok', city: 'Maringá', state: 'PR', cpf: genCPF(902), acceptAds: true, acceptCashbackTerms: true }, T0);
    await startCardSubscription({ userId: c.id }, T0, fake);
    const s = await one<any>('select card_sub_ref from subscriptions where user_id=$1', [c.id]);
    await handleCardPayment('asaas', 'PAYMENT_CONFIRMED', { id: 'pay_p1', subscription: s.card_sub_ref, value: 48 }, T0);
    const u = await one<any>('select premium_until from users where id=$1', [c.id]);
    expect(new Date(u.premium_until).getUTCFullYear()).toBe(2027);
  });

  it('o Asaas cria a assinatura no cartão e devolve o link do cartão', async () => {
    const seen: string[] = [];
    const f = (async (url: string, init?: any) => {
      seen.push(`${init?.method || 'GET'} ${url.replace('https://api.test/v3', '')}`);
      const body = url.includes('/customers?') ? { data: [{ id: 'cus_1' }] } : url.includes('/payments') ? { data: [{ invoiceUrl: 'https://asaas.test/i/1' }] } : { id: 'sub_9' };
      return { ok: true, status: 200, json: async () => body };
    }) as any;
    const p = asaasProvider('k', 'https://api.test/v3', f);
    const r = await p.createSubscription!({ amountCents: 4990, nextDueDate: '2027-01-01', cycle: 'MONTHLY', description: 'x', externalReference: 'sub:1', customer: { name: 'L', email: 'l@l.com', cpfCnpj: null, externalId: 'b1' } });
    expect(r).toEqual({ provider: 'asaas', ref: 'sub_9', url: 'https://asaas.test/i/1' });
    await p.cancelSubscription!('sub_9');
    expect(seen).toContain('POST /subscriptions');
    expect(seen).toContain('DELETE /subscriptions/sub_9');
  });
});
