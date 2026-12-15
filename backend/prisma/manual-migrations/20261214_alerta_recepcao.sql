-- Alerta da recepção (rodar uma vez): paciente que ficou devendo, sumiu ou causou confusão.
-- Projeto: DentalPos One (lfeqfzvmasqnnmqvkjyg). Confira o nome do projeto no canto da tela antes de rodar.
create table if not exists "PatientReceptionAlert" (
  id text primary key,
  "clinicId" text not null,
  "tenantId" text not null,
  "patientId" text not null,
  kind text not null default 'OUTRO',
  note text,
  "blockBooking" boolean not null default true,
  active boolean not null default true,
  "createdById" text,
  "createdByName" text,
  "createdAt" timestamp(3) not null default now(),
  "resolvedAt" timestamp(3),
  "resolvedById" text,
  "resolvedNote" text
);
create index if not exists "PatientReceptionAlert_clinic_patient_idx" on "PatientReceptionAlert" ("clinicId","patientId","active");
alter table "PatientReceptionAlert" enable row level security;
revoke all on "PatientReceptionAlert" from anon, authenticated;
select count(*) as linhas from "PatientReceptionAlert";
