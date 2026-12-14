import { one, q, tx, UserError } from '../db';
import { config } from '../config';
import { campaignHtml } from '../email';
import { brl } from '../format';
import { PaymentProvider, paymentProvider } from '../payments';
import { moderateCampaign } from '../moderation';
import { subscriptionState } from './cashback';
import { attachChargeFor } from './billing';
import { invoiceNotices } from './notify';

const DAY = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Base da loja: clientes que já compraram nela e aceitaram promoções por e-mail */
const BASE_SQL = `select distinct u.id, u.email from users u join purchases p on p.consumer_id=u.id and p.business_id=$1 and p.status='confirmed'
  where u.role='consumer' and u.email_optin and u.email not like '%@excluida.invalid'`;

export async function adsBase(businessId: string) {
  const r = await one<{ n: string }>(`select count(*) n from (${BASE_SQL}) b`, [businessId]);
  return Number(r!.n);
}

export async function adsBalance(businessId: string) {
  const r = await one<{ balance_cents: string }>('select balance_cents from ads_wallets where business_id=$1', [businessId]);
  return Number(r?.balance_cents || 0);
}

export async function adsStatus(businessId: string) {
  const base = await adsBase(businessId);
  const used = await one<{ n: string }>(`select count(*) n from campaigns where business_id=$1 and scope='ads' and status not in ('canceled')`, [businessId]);
  return {
    base,
    minAudience: config.adsMinAudience,
    eligible: base >= config.adsMinAudience,
    pricePerMessageCents: config.adsPricePerMessageCents,
    balanceCents: await adsBalance(businessId),
    firstFree: Number(used!.n) === 0,
  };
}

export async function adsCampaigns(businessId: string) {
  return q<any>(`select * from campaigns where business_id=$1 and scope='ads' order by created_at desc limit 50`, [businessId]);
}

/** Recarga pré-paga: gera a fatura; o saldo entra quando a fatura é paga */
export async function buyAdsCredit(businessId: string, actorId: string, amountCents: number, now = new Date(), provider: PaymentProvider = paymentProvider()) {
  amountCents = Math.round(amountCents);
  if (!Number.isFinite(amountCents) || amountCents < config.adsMinTopupCents) throw new UserError(`A recarga mínima é ${brl(config.adsMinTopupCents)}`);
  if (amountCents > 5_000_000) throw new UserError('Recarga máxima de R$ 50.000 por vez');
  const invoiceId = await tx(async (c) => {
    const own = await one(`select 1 from business_members where business_id=$1 and user_id=$2 and role='owner'`, [businessId, actorId], c);
    if (!own) throw new UserError('Só o dono pode recarregar o OffSmart Ads');
    const inv = await one<{ id: string }>(
      `insert into invoices (business_id, amount_cents, due_date, created_at) values ($1,$2,$3,$4) returning id`,
      [businessId, amountCents, iso(new Date(now.getTime() + config.invoiceDueDays * DAY)), now],
      c,
    );
    await c.query(`insert into invoice_items (invoice_id, kind, description, amount_cents) values ($1,'ads_credit',$2,$3)`, [inv!.id, 'Recarga OffSmart Ads (pré-pago)', amountCents]);
    await c.query('insert into ads_topups (business_id, invoice_id, amount_cents) values ($1,$2,$3)', [businessId, inv!.id, amountCents]);
    return inv!.id;
  });
  await attachChargeFor(invoiceId, provider);
  await invoiceNotices([invoiceId]);
  return invoiceId;
}

export type AdsInput = { businessId: string; actorId: string; subject: string; body: string; scheduledAt?: Date | null };

/** Passo 1: o dono programa a campanha. Ela passa pela revisão do robô e fica aguardando a aprovação final dele. */
export async function createAdsCampaign(input: AdsInput, now = new Date()) {
  const subject = (input.subject || '').trim();
  const body = (input.body || '').trim();
  if (subject.length < 4 || subject.length > 120) throw new UserError('O assunto deve ter entre 4 e 120 caracteres');
  if (body.length < 10 || body.length > 4000) throw new UserError('A mensagem deve ter entre 10 e 4.000 caracteres');
  if (input.scheduledAt && input.scheduledAt.getTime() < now.getTime() - 60000) throw new UserError('A data de envio precisa ser futura');
  const verdict = await moderateCampaign(subject, body);
  if (!verdict.ok) throw new UserError(`Campanha reprovada na revisão: ${verdict.reason}`);
  return tx(async (c) => {
    const own = await one(`select 1 from business_members where business_id=$1 and user_id=$2 and role='owner'`, [input.businessId, input.actorId], c);
    if (!own) throw new UserError('Só o dono pode criar campanhas do Ads');
    await one('select id from businesses where id=$1 for update', [input.businessId], c);
    const sub = await subscriptionState(c, { businessId: input.businessId }, now);
    if (!sub.ok) throw new UserError('A assinatura da empresa está vencida. Regularize para usar o Ads.');
    const base = await one<{ n: string }>(`select count(*) n from (${BASE_SQL}) b`, [input.businessId], c);
    if (Number(base!.n) < config.adsMinAudience) throw new UserError(`O OffSmart Ads libera com ${config.adsMinAudience} clientes na sua base. Hoje você tem ${base!.n}.`);
    const prev = await one<{ n: string }>(`select count(*) n from campaigns where business_id=$1 and scope='ads' and status not in ('canceled')`, [input.businessId], c);
    const free = Number(prev!.n) === 0;
    const price = free ? 0 : config.adsPricePerMessageCents;
    const camp = await one<{ id: string }>(
      `insert into campaigns (business_id, scope, subject, body, status, created_at, moderation, scheduled_at, price_per_message_cents, recipients, cost_cents, free_first)
       values ($1,'ads',$2,$3,'review',$4,$5,$6,$7,$8,$9,$10) returning id`,
      [input.businessId, subject, body, now, verdict, input.scheduledAt || null, price, Number(base!.n), price * Number(base!.n), free],
      c,
    );
    return { campaignId: camp!.id, recipients: Number(base!.n), costCents: price * Number(base!.n), free };
  });
}

/** Passo 2: o dono aprova. Debita o saldo e coloca os e-mails na fila (no horário agendado, se houver). */
export async function approveAdsCampaign(campaignId: string, businessId: string, actorId: string, now = new Date()) {
  return tx(async (c) => {
    const own = await one(`select 1 from business_members where business_id=$1 and user_id=$2 and role='owner'`, [businessId, actorId], c);
    if (!own) throw new UserError('Só o dono pode aprovar o envio');
    const camp = await one<any>(`select * from campaigns where id=$1 and business_id=$2 and scope='ads' for update`, [campaignId, businessId], c);
    if (!camp || camp.status !== 'review') throw new UserError('Esta campanha não está aguardando aprovação');
    const biz = await one<{ name: string; city: string; state: string }>('select name, city, state from businesses where id=$1', [businessId], c);
    const sub = await subscriptionState(c, { businessId }, now);
    if (!sub.ok) throw new UserError('A assinatura da empresa está vencida. Regularize para enviar.');
    const audience = await q<{ id: string; email: string }>(`${BASE_SQL} order by u.id`, [businessId], c);
    if (audience.length < config.adsMinAudience) throw new UserError(`A base caiu abaixo de ${config.adsMinAudience} clientes. O Ads fica indisponível até voltar.`);
    const price = camp.free_first ? 0 : config.adsPricePerMessageCents;
    const cost = price * audience.length;
    if (cost > 0) {
      const w = await one<{ balance_cents: string }>('select balance_cents from ads_wallets where business_id=$1 for update', [businessId], c);
      const bal = Number(w?.balance_cents || 0);
      if (bal < cost) throw new UserError(`Recarga insuficiente: o envio custa ${brl(cost)} e você tem ${brl(bal)} disponível. Recarregue o Ads.`);
      await c.query('update ads_wallets set balance_cents = balance_cents - $2 where business_id=$1', [businessId, cost]);
      await c.query(`insert into ads_ledger (business_id, kind, amount_cents, campaign_id) values ($1,'spend',$2,$3)`, [businessId, -cost, campaignId]);
    }
    const offerRow = await one<{ kind: string; value: number }>(`select kind, value from cashback_rules where business_id=$1 and active order by case when kind='percent' then value*100 else value end desc limit 1`, [businessId], c);
    const offer = offerRow ? (offerRow.kind === 'percent' ? `${offerRow.value / 100}% de desconto para as suas compras` : `${brl(offerRow.value)} de desconto por compra`) : null;
    const html = campaignHtml({ businessName: biz!.name, city: `${biz!.city}/${biz!.state}`, subject: camp.subject, body: camp.body, offer, unsubscribeUrl: '{{UNSUB}}' });
    const sendAfter = camp.scheduled_at && new Date(camp.scheduled_at) > now ? camp.scheduled_at : now;
    for (const a of audience) {
      await c.query('insert into email_outbox (campaign_id, to_email, user_id, subject, html, send_after) values ($1,$2,$3,$4,$5,$6)', [campaignId, a.email, a.id, camp.subject, html, sendAfter]);
    }
    await c.query(`update campaigns set status='queued', approved_at=$2, recipients=$3, cost_cents=$4, price_per_message_cents=$5 where id=$1`, [campaignId, now, audience.length, cost, price]);
    await c.query(`insert into audit_log (actor_id, action, data) values ($1,'ads_approved',$2)`, [actorId, { campaignId, recipients: audience.length, cost }]);
    return { recipients: audience.length, costCents: cost };
  });
}

/** Cancela antes do envio; o valor volta ao saldo se já tinha sido debitado e nada saiu */
export async function cancelAdsCampaign(campaignId: string, businessId: string, actorId: string) {
  return tx(async (c) => {
    const own = await one(`select 1 from business_members where business_id=$1 and user_id=$2 and role='owner'`, [businessId, actorId], c);
    if (!own) throw new UserError('Só o dono pode cancelar');
    const camp = await one<any>(`select * from campaigns where id=$1 and business_id=$2 and scope='ads' for update`, [campaignId, businessId], c);
    if (!camp || !['review', 'queued'].includes(camp.status)) throw new UserError('Esta campanha não pode mais ser cancelada');
    if (camp.status === 'queued') {
      const del = await c.query(`delete from email_outbox where campaign_id=$1 and status='pending' and attempts=0`, [campaignId]);
      const left = await one<{ n: string }>('select count(*) n from email_outbox where campaign_id=$1', [campaignId], c);
      const removed = del.rowCount || 0;
      const refund = Number(camp.price_per_message_cents) * removed;
      if (refund > 0) {
        await c.query(`insert into ads_wallets (business_id, balance_cents) values ($1,$2) on conflict (business_id) do update set balance_cents = ads_wallets.balance_cents + excluded.balance_cents`, [businessId, refund]);
        await c.query(`insert into ads_ledger (business_id, kind, amount_cents, campaign_id) values ($1,'refund',$2,$3)`, [businessId, refund, campaignId]);
      }
      if (Number(left!.n) > 0) {
        await c.query(`update campaigns set status='sending', recipients=$2 where id=$1`, [campaignId, Number(left!.n)]);
        return { refundCents: refund, partial: true };
      }
      await c.query(`update campaigns set status='canceled' where id=$1`, [campaignId]);
      return { refundCents: refund, partial: false };
    }
    await c.query(`update campaigns set status='canceled' where id=$1`, [campaignId]);
    return { refundCents: 0, partial: false };
  });
}
