-- Baixa com autorização (quem lança pede a baixa; Dr. Robson, Dra. Cássia ou Márcia autorizam).
-- Rodar no editor SQL do projeto DentalPos One (lfeqfzvmasqnnmqvkjyg). Tabela nova: RLS ligado, sem acesso para anon/authenticated.

CREATE TABLE IF NOT EXISTS "SettlementRequest" (
  "id" TEXT PRIMARY KEY,
  "clinicId" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "financialEntryId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDENTE',
  "method" TEXT NOT NULL,
  "paidAt" TIMESTAMP(3) NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "details" JSONB,
  "proofs" JSONB,
  "note" TEXT,
  "requestedById" TEXT NOT NULL,
  "requestedByName" TEXT NOT NULL,
  "decidedById" TEXT,
  "decidedByName" TEXT,
  "decidedAt" TIMESTAMP(3),
  "decisionNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "SettlementRequest_clinicId_status_idx" ON "SettlementRequest"("clinicId","status");
CREATE INDEX IF NOT EXISTS "SettlementRequest_financialEntryId_idx" ON "SettlementRequest"("financialEntryId");

ALTER TABLE "SettlementRequest" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "SettlementRequest" FROM anon, authenticated;
