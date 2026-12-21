-- Tabela de preços, negociação e orçamentos (rodar uma vez).
-- Projeto: DentalPos One (lfeqfzvmasqnnmqvkjyg). Confira o nome do projeto no canto da tela antes de rodar.
create table if not exists "PriceProcedure" (
  id text primary key, "clinicId" text not null, "tenantId" text not null,
  specialty text not null, name text not null, unit text not null default 'unidade',
  "basePrice" numeric(12,2) not null, "operationalCost" numeric(12,2) not null default 0, "labCost" numeric(12,2) not null default 0,
  "minPrice" numeric(12,2), active boolean not null default true, "sortOrder" integer not null default 0,
  "createdAt" timestamp(3) not null default now(), "updatedAt" timestamp(3) not null default now()
);
create index if not exists "PriceProcedure_clinic_idx" on "PriceProcedure" ("clinicId","active","specialty");
create table if not exists "PriceSetting" (
  "clinicId" text primary key, data jsonb not null, "updatedAt" timestamp(3) not null default now()
);
create table if not exists "PriceChangeLog" (
  id text primary key, "clinicId" text not null, "procedureId" text, procedure text, kind text not null,
  field text, "oldValue" text, "newValue" text, note text, "actorId" text, "actorName" text,
  "createdAt" timestamp(3) not null default now()
);
create index if not exists "PriceChangeLog_clinic_idx" on "PriceChangeLog" ("clinicId","createdAt");
create table if not exists "PriceQuote" (
  id text primary key, "clinicId" text not null, "tenantId" text not null, "patientName" text not null,
  "clinicType" text not null default 'CONVENCIONAL', payment jsonb not null, items jsonb not null, totals jsonb not null,
  notes text, "createdById" text, "createdByName" text, "createdAt" timestamp(3) not null default now()
);
create index if not exists "PriceQuote_clinic_idx" on "PriceQuote" ("clinicId","createdAt");
alter table "PriceProcedure" enable row level security; revoke all on "PriceProcedure" from anon, authenticated;
alter table "PriceSetting" enable row level security; revoke all on "PriceSetting" from anon, authenticated;
alter table "PriceChangeLog" enable row level security; revoke all on "PriceChangeLog" from anon, authenticated;
alter table "PriceQuote" enable row level security; revoke all on "PriceQuote" from anon, authenticated;
select count(*) as tabelas from information_schema.tables where table_name in ('PriceProcedure','PriceSetting','PriceChangeLog','PriceQuote');
