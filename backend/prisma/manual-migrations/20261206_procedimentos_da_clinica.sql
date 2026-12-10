-- Procedimentos da clínica: valor padrão de cada procedimento e contagem de uso ("mais usados").
-- Rodar no editor SQL do projeto DentalPos One (lfeqfzvmasqnnmqvkjyg). Tabela nova: RLS ligado, sem acesso para anon/authenticated.

CREATE TABLE IF NOT EXISTS "ClinicProcedure" (
  "id" TEXT PRIMARY KEY,
  "clinicId" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "nameKey" TEXT NOT NULL,
  "defaultValue" DECIMAL(12,2),
  "usageCount" INTEGER NOT NULL DEFAULT 0,
  "lastUsedAt" TIMESTAMP(3),
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "ClinicProcedure_clinic_nameKey_key" ON "ClinicProcedure"("clinicId","tenantId","nameKey");
CREATE INDEX IF NOT EXISTS "ClinicProcedure_usage_idx" ON "ClinicProcedure"("clinicId","usageCount" DESC);

ALTER TABLE "ClinicProcedure" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "ClinicProcedure" FROM anon, authenticated;
