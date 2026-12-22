-- Contas a pagar recebidas por e-mail (rodar uma vez).
-- Projeto: DentalPos One (lfeqfzvmasqnnmqvkjyg). Confira o nome do projeto no canto da tela antes de rodar.
create table if not exists "InboundBill" (
  id text primary key, "clinicId" text not null, "tenantId" text not null,
  "messageId" text, "fromEmail" text, subject text, "attachmentName" text,
  status text not null default 'PENDING', extracted jsonb not null, note text,
  "financialEntryId" text, "createdAt" timestamp(3) not null default now(),
  "decidedAt" timestamp(3), "decidedById" text
);
create index if not exists "InboundBill_clinic_idx" on "InboundBill" ("clinicId","status","createdAt");
alter table "InboundBill" enable row level security;
revoke all on "InboundBill" from anon, authenticated;
select count(*) as linhas from "InboundBill";
