-- Contas recorrentes: empresa/pessoa de quem é a despesa e marcação de rateio (22/12/2026).
-- Só adiciona colunas (não apaga nada). Rodar no projeto DentalPos One (lfeqfzvmasqnnmqvkjyg).
ALTER TABLE "RecurringBill" ADD COLUMN IF NOT EXISTS "issuerEntity" TEXT;
ALTER TABLE "RecurringBill" ADD COLUMN IF NOT EXISTS "rateio" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "RecurringBill" ADD COLUMN IF NOT EXISTS "rateioNote" TEXT;
