-- Offsmart (clube de descontos do CompletoDonto): cupons enviados aos pacientes (rodar uma vez).
-- Projeto: DentalPos One (lfeqfzvmasqnnmqvkjyg). Confira o nome do projeto no canto da tela antes de rodar.
create table if not exists "OffsmartVoucher" (
  id text primary key,
  "clinicId" text not null,
  "tenantId" text not null,
  "patientId" text not null,
  code text not null,
  amount numeric(12,2) not null,
  reason text not null default 'MANUAL',
  status text not null default 'ACTIVE',
  "issuedAt" timestamp(3) not null default now(),
  "expiresAt" timestamp(3) not null,
  "emailedAt" timestamp(3),
  "emailTo" text,
  "whatsappSentAt" timestamp(3),
  "whatsappSentById" text,
  "usedAt" timestamp(3),
  "usedAmount" numeric(12,2),
  "usedById" text,
  constraint "OffsmartVoucher_amount_max" check (amount > 0 and amount <= 100)
);
create unique index if not exists "OffsmartVoucher_clinic_code_key" on "OffsmartVoucher" ("clinicId", code);
create index if not exists "OffsmartVoucher_clinic_patient_idx" on "OffsmartVoucher" ("clinicId", "patientId");
create index if not exists "OffsmartVoucher_clinic_status_idx" on "OffsmartVoucher" ("clinicId", status);
alter table "OffsmartVoucher" enable row level security;
revoke all on "OffsmartVoucher" from anon, authenticated;
select count(*) as linhas from "OffsmartVoucher";
