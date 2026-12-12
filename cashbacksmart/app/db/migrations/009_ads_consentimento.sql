-- 009: Cashbacksmart Ads (campanhas pré-pagas da loja para a própria base) + consentimento de promoções

-- Consentimento de promoções (LGPD): quando, em qual versão do texto e por quais canais
alter table users add column if not exists promo_consent_at timestamptz;
alter table users add column if not exists promo_consent_version text;
alter table users add column if not exists promo_channels text[] not null default '{}';
update users set promo_consent_at = created_at, promo_consent_version = 'v1-2026-10', promo_channels = array['app','email']
 where role = 'consumer' and email_optin and promo_consent_at is null;

-- Campanhas: novo escopo 'ads', novos status e agendamento
alter table campaigns drop constraint if exists campaigns_scope_check;
alter table campaigns add constraint campaigns_scope_check check (scope in ('local','national','ads'));
alter table campaigns drop constraint if exists campaigns_status_check;
alter table campaigns add constraint campaigns_status_check check (status in ('draft','review','queued','sending','sent','failed','canceled'));
alter table campaigns add column if not exists scheduled_at timestamptz;
alter table campaigns add column if not exists approved_at timestamptz;
alter table campaigns add column if not exists price_per_message_cents int not null default 0;
alter table campaigns add column if not exists cost_cents bigint not null default 0;
alter table campaigns add column if not exists free_first boolean not null default false;
alter table email_outbox add column if not exists send_after timestamptz;

-- Carteira pré-paga do Ads
create table ads_wallets (
  business_id uuid primary key references businesses(id),
  balance_cents bigint not null default 0 check (balance_cents >= 0)
);
create table ads_topups (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  invoice_id uuid not null references invoices(id),
  amount_cents bigint not null check (amount_cents > 0),
  credited_at timestamptz,
  created_at timestamptz not null default now()
);
create index ads_topups_invoice_idx on ads_topups (invoice_id);
create table ads_ledger (
  id bigserial primary key,
  business_id uuid not null references businesses(id),
  kind text not null check (kind in ('topup','spend','refund')),
  amount_cents bigint not null,
  campaign_id uuid references campaigns(id),
  created_at timestamptz not null default now()
);
create index ads_ledger_business_idx on ads_ledger (business_id, id desc);

alter table invoice_items drop constraint if exists invoice_items_kind_check;
alter table invoice_items add constraint invoice_items_kind_check check (kind in ('subscription','cashback_fee','campaign_package','premium','ads_credit'));

-- Segurança: RLS ligado e sem acesso para anon/authenticated (o app acessa pelo servidor)
alter table ads_wallets enable row level security;
alter table ads_topups enable row level security;
alter table ads_ledger enable row level security;
do $$
declare t text;
begin
  foreach t in array array['ads_wallets','ads_topups','ads_ledger'] loop
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on public.%I from anon', t); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on public.%I from authenticated', t); end if;
  end loop;
end $$;
