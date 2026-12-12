import { describe, it, expect, afterAll } from 'vitest';
import { pool, one } from '../lib/db';
import { config } from '../lib/config';
import { registerConsumer, registerBusiness } from '../lib/services/accounts';
import { registerPurchase } from '../lib/services/cashback';
import { markInvoicePaid } from '../lib/services/billing';
import { processOutbox } from '../lib/services/campaigns';
import { adsStatus, buyAdsCredit, createAdsCampaign, approveAdsCampaign, cancelAdsCampaign } from '../lib/services/ads';
import { genCPF, genCNPJ } from './helpers';
import type { MailSender } from '../lib/email';

const T0 = new Date('2026-11-02T15:00:00Z');
const PW = 'Cliente#2026';
afterAll(async () => {
  await pool().end();
});

const sender: MailSender = {
  async sendBatch(m: any[]) {
    return m.map((_x: any, i: number) => ({ ok: true, id: 'id' + i }));
  },
} as any;
const outboxOf = async (campaignId: string, status: string) =>
  Number((await one<{ n: string }>('select count(*) n from email_outbox where campaign_id=$1 and status=$2', [campaignId, status]))!.n);

async function lojaComClientes(tag: string, n: number) {
  const biz = await registerBusiness({ name: 'Dono ' + tag, email: `dono-${tag}@t.com`, phone: '44988880000', password: PW, city: 'Maringá', state: 'PR', businessName: 'Loja ' + tag, cnpj: genCNPJ(700 + tag.length * 31 + n), category: 'Alimentação', cashbackKind: 'percent', cashbackValue: 1000, welcome: null, acceptAds: true }, T0);
  for (let i = 0; i < n; i++) {
    const c = await registerConsumer({ name: 'C' + i, email: `c${i}-${tag}@t.com`, phone: '449911' + String(10000 + i + tag.length * 100), password: PW, city: 'Maringá', state: 'PR', cpf: genCPF(5000 + i * 7 + tag.length * 1000), acceptAds: true, acceptCashbackTerms: true }, T0);
    const code = (await one<{ member_code: string }>('select member_code from users where id=$1', [c.id]))!.member_code;
    await registerPurchase({ businessId: biz.businessId, actorId: biz.id, customer: code, amountCents: 5000 }, T0);
  }
  return biz;
}

describe('Cashbacksmart Ads', () => {
  it('consentimento de promoções fica registrado no cadastro', async () => {
    const c = await registerConsumer({ name: 'Consent', email: 'consent@t.com', phone: '44991119999', password: PW, city: 'Maringá', state: 'PR', cpf: genCPF(4321), acceptAds: true, acceptCashbackTerms: true }, T0);
    const u = await one<any>('select promo_consent_at, promo_consent_version, promo_channels from users where id=$1', [c.id]);
    expect(u.promo_consent_at).not.toBeNull();
    expect(u.promo_channels).toEqual(expect.arrayContaining(['app', 'email', 'sms', 'whatsapp', 'telegram']));
  });

  it('só libera com a base mínima de clientes', async () => {
    config.adsMinAudience = 3;
    const biz = await lojaComClientes('a', 2);
    expect((await adsStatus(biz.businessId)).eligible).toBe(false);
    await expect(createAdsCampaign({ businessId: biz.businessId, actorId: biz.id, subject: 'Oferta da semana', body: 'Venha conferir nossas ofertas com cashback.' }, T0)).rejects.toThrow('libera com 3 clientes');
  });

  it('primeira campanha grátis: revisão, aprovação e envio só depois', async () => {
    config.adsMinAudience = 3;
    const biz = await lojaComClientes('bb', 3);
    const r = await createAdsCampaign({ businessId: biz.businessId, actorId: biz.id, subject: 'Oferta da semana', body: 'Venha conferir nossas ofertas com cashback.' }, T0);
    expect(r).toMatchObject({ recipients: 3, costCents: 0, free: true });
    expect(await one('select 1 from email_outbox where campaign_id=$1', [r.campaignId])).toBeNull(); // nada sai antes da aprovação
    await approveAdsCampaign(r.campaignId, biz.businessId, biz.id, T0);
    await processOutbox(5000, sender, T0);
    expect(await outboxOf(r.campaignId, 'sent')).toBe(3);
    expect((await one<any>('select status from campaigns where id=$1', [r.campaignId]))!.status).toBe('sent');
  });

  it('segunda campanha é pré-paga: sem saldo não envia; com saldo debita; cancelar devolve', async () => {
    config.adsMinAudience = 3;
    const biz = await lojaComClientes('ccc', 3);
    const first = await createAdsCampaign({ businessId: biz.businessId, actorId: biz.id, subject: 'Primeira campanha', body: 'Mensagem de abertura para toda a base.' }, T0);
    await approveAdsCampaign(first.campaignId, biz.businessId, biz.id, T0);
    const second = await createAdsCampaign({ businessId: biz.businessId, actorId: biz.id, subject: 'Segunda campanha', body: 'Mensagem agendada para o fim de semana.', scheduledAt: new Date(T0.getTime() + 3 * 86400000) }, T0);
    expect(second.free).toBe(false);
    expect(second.costCents).toBe(3 * config.adsPricePerMessageCents);
    await expect(approveAdsCampaign(second.campaignId, biz.businessId, biz.id, T0)).rejects.toThrow('Saldo insuficiente');

    await expect(buyAdsCredit(biz.businessId, biz.id, 100, T0)).rejects.toThrow('mínima');
    const inv = await buyAdsCredit(biz.businessId, biz.id, 5000, T0);
    expect((await adsStatus(biz.businessId)).balanceCents).toBe(0); // só entra quando paga
    await markInvoicePaid(inv, T0);
    expect((await adsStatus(biz.businessId)).balanceCents).toBe(5000);

    await approveAdsCampaign(second.campaignId, biz.businessId, biz.id, T0);
    expect((await adsStatus(biz.businessId)).balanceCents).toBe(5000 - second.costCents);
    await processOutbox(5000, sender, T0); // ainda não é a data agendada
    expect(await outboxOf(second.campaignId, 'sent')).toBe(0);
    expect(await outboxOf(second.campaignId, 'pending')).toBe(3);
    const c = await cancelAdsCampaign(second.campaignId, biz.businessId, biz.id);
    expect(c.refundCents).toBe(second.costCents);
    expect((await adsStatus(biz.businessId)).balanceCents).toBe(5000);
  });

  it('campanha com golpe é reprovada na revisão', async () => {
    config.adsMinAudience = 3;
    const biz = await lojaComClientes('dddd', 3);
    await expect(createAdsCampaign({ businessId: biz.businessId, actorId: biz.id, subject: 'Ganhe dinheiro fácil', body: 'Envie sua senha e o código do cartão para receber o prêmio.' }, T0)).rejects.toThrow();
  });
});

describe('Proteção contra varredura de clientes', () => {
  it('trava a loja que erra muitas buscas por CPF/celular', async () => {
    const biz = await lojaComClientes('scanner', 1);
    let travou = false;
    for (let i = 0; i < 20; i++) {
      try {
        await registerPurchase({ businessId: biz.businessId, actorId: biz.id, customer: '1234567' + String(1000 + i), amountCents: 1000 }, T0);
      } catch (e: any) {
        if (/Por segurança/.test(e.message)) { travou = true; break; }
      }
    }
    expect(travou).toBe(true);
  });
});

describe('Avisos, saldo por loja e descadastro', () => {
  it('compra avisa o cliente (com prazo de 30 dias) e a loja; saldo é só da loja', async () => {
    const biz = await lojaComClientes('avisos', 1);
    const cli = await one<any>(`select id, email from users where email like 'c0-avisos%'`);
    const msg = await one<any>(`select html from email_outbox where to_email=$1 and kind='cashback' order by id desc limit 1`, [cli.email]);
    expect(msg.html).toMatch(/Você tem até \d{2}\/\d{2}\/\d{4}/);
    expect(msg.html).toMatch(/Premium/);
    const dono = await one<any>(`select email from users where id=$1`, [biz.id]);
    const aviso = await one<any>(`select html from email_outbox where to_email=$1 and kind='store_purchase' order by id desc limit 1`, [dono.email]);
    expect(aviso.html).toMatch(/Saldo de cashback desse cliente na sua loja/);
    const { balancesByCustomer } = await import('../lib/services/catalog');
    const b = await balancesByCustomer(biz.businessId);
    expect(b).toHaveLength(1);
    expect(Number(b[0].balance)).toBe(500);
  });

  it('página de descadastro mostra o apelo e só descadastra na confirmação', async () => {
    const { GET, POST } = await import('../app/api/descadastrar/route');
    const { unsubscribeToken } = await import('../lib/services/campaigns');
    const c = await registerConsumer({ name: 'Maria Souza', email: 'maria-unsub@t.com', phone: '44991117777', password: PW, city: 'Maringá', state: 'PR', cpf: genCPF(7777), acceptAds: true, acceptCashbackTerms: true }, T0);
    const url = `http://x/api/descadastrar?t=${unsubscribeToken(c.id)}`;
    const { NextRequest } = await import('next/server');
    const html = await (await GET(new NextRequest(url))).text();
    expect(html).toMatch(/Maria, antes de ir embora/);
    expect((await one<any>('select email_optin from users where id=$1', [c.id]))!.email_optin).toBe(true);
    await POST(new NextRequest(url, { method: 'POST' }));
    expect((await one<any>('select email_optin from users where id=$1', [c.id]))!.email_optin).toBe(false);
  });
});
