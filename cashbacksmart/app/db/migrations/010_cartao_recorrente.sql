-- 010: cobrança recorrente no cartão (assinatura do provedor de pagamento, hoje o Asaas)
alter table subscriptions add column if not exists card_provider text;
alter table subscriptions add column if not exists card_sub_ref text;
alter table subscriptions add column if not exists card_status text check (card_status in ('pending','active','failed','canceled'));
create unique index if not exists subscriptions_card_ref_uq on subscriptions (card_provider, card_sub_ref) where card_sub_ref is not null;
