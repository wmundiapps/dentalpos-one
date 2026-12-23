-- Mercado CompletoDonto (23/12/2026): classificados de consultório (venda/locação) e banco de empregos.
-- Sem marketplace, sem retenção, sem comissão: o acesso é por assinatura (R$ 100/semestre ou R$ 190/ano), guardada na flag MARKET_ACCESS.
-- Tabelas novas nascem com RLS ligado e sem acesso para anon/authenticated. Só cria; não apaga nada.
-- Rodar no projeto DentalPos One (lfeqfzvmasqnnmqvkjyg).
CREATE TABLE IF NOT EXISTS "MarketListing" (
  "id" TEXT PRIMARY KEY, "clinicId" TEXT NOT NULL, "tenantId" TEXT NOT NULL, "userId" TEXT,
  "kind" TEXT NOT NULL, "title" TEXT NOT NULL, "description" TEXT NOT NULL, "city" TEXT NOT NULL, "state" TEXT NOT NULL,
  "priceCents" INTEGER NOT NULL, "rentUnit" TEXT, "contactName" TEXT NOT NULL, "contactPhone" TEXT,
  "status" TEXT NOT NULL DEFAULT 'ATIVO',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS "MarketListing_kind_idx" ON "MarketListing"("kind","status","state","city");
CREATE INDEX IF NOT EXISTS "MarketListing_clinic_idx" ON "MarketListing"("clinicId","createdAt");

CREATE TABLE IF NOT EXISTS "MarketJobProfile" (
  "id" TEXT PRIMARY KEY, "clinicId" TEXT NOT NULL, "tenantId" TEXT NOT NULL, "userId" TEXT,
  "name" TEXT NOT NULL, "email" TEXT NOT NULL, "whatsapp" TEXT NOT NULL, "city" TEXT NOT NULL, "state" TEXT NOT NULL,
  "role" TEXT NOT NULL, "experience" TEXT, "years" INTEGER NOT NULL DEFAULT 0, "council" TEXT, "availability" TEXT,
  "visible" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS "MarketJobProfile_role_idx" ON "MarketJobProfile"("role","state","city");
CREATE INDEX IF NOT EXISTS "MarketJobProfile_clinic_idx" ON "MarketJobProfile"("clinicId");

CREATE TABLE IF NOT EXISTS "MarketJobOpening" (
  "id" TEXT PRIMARY KEY, "clinicId" TEXT NOT NULL, "tenantId" TEXT NOT NULL, "userId" TEXT,
  "role" TEXT NOT NULL, "title" TEXT NOT NULL, "description" TEXT NOT NULL, "city" TEXT NOT NULL, "state" TEXT NOT NULL,
  "contract" TEXT, "contactName" TEXT NOT NULL, "contactEmail" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'ABERTA',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS "MarketJobOpening_role_idx" ON "MarketJobOpening"("role","status","state","city");
CREATE INDEX IF NOT EXISTS "MarketJobOpening_clinic_idx" ON "MarketJobOpening"("clinicId","createdAt");

ALTER TABLE "MarketListing" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketJobProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketJobOpening" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "MarketListing", "MarketJobProfile", "MarketJobOpening" FROM anon, authenticated;
