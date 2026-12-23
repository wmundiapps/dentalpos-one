-- Mercado CompletoDonto (23/12/2026): classificados, materiais com pagamento retido e empregos.
-- Tabelas novas nascem com RLS ligado e sem acesso para anon/authenticated. Só cria; não apaga nada.
-- Rodar no projeto DentalPos One (lfeqfzvmasqnnmqvkjyg).
CREATE TABLE IF NOT EXISTS "MarketListing" (
  "id" TEXT PRIMARY KEY, "clinicId" TEXT NOT NULL, "tenantId" TEXT NOT NULL, "userId" TEXT,
  "kind" TEXT NOT NULL, "title" TEXT NOT NULL, "description" TEXT NOT NULL, "city" TEXT NOT NULL, "state" TEXT NOT NULL,
  "priceCents" INTEGER NOT NULL, "rentUnit" TEXT, "condition" TEXT, "quantity" INTEGER NOT NULL DEFAULT 1, "category" TEXT,
  "contactName" TEXT NOT NULL, "contactPhone" TEXT, "status" TEXT NOT NULL DEFAULT 'ATIVO',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS "MarketListing_kind_idx" ON "MarketListing"("kind","status","state","city");
CREATE INDEX IF NOT EXISTS "MarketListing_clinic_idx" ON "MarketListing"("clinicId");

CREATE TABLE IF NOT EXISTS "MarketOrder" (
  "id" TEXT PRIMARY KEY, "listingId" TEXT NOT NULL, "title" TEXT NOT NULL, "quantity" INTEGER NOT NULL DEFAULT 1,
  "amountCents" INTEGER NOT NULL, "feeCents" INTEGER NOT NULL, "sellerNetCents" INTEGER NOT NULL,
  "buyerClinicId" TEXT NOT NULL, "buyerTenantId" TEXT NOT NULL, "buyerUserId" TEXT, "sellerClinicId" TEXT NOT NULL,
  "buyerName" TEXT NOT NULL, "buyerDoc" TEXT NOT NULL, "sellerName" TEXT NOT NULL, "sellerDoc" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'AGUARDANDO_ACEITE', "termsVersion" TEXT NOT NULL,
  "buyerAcceptedAt" TIMESTAMP(3), "sellerAcceptedAt" TIMESTAMP(3),
  "paymentProvider" TEXT NOT NULL DEFAULT 'MERCADOPAGO', "paymentRef" TEXT, "paymentUrl" TEXT, "paidAt" TIMESTAMP(3),
  "trackingCode" TEXT, "shippedAt" TIMESTAMP(3), "buyerConfirmedAt" TIMESTAMP(3), "releasedAt" TIMESTAMP(3), "releasedById" TEXT,
  "disputeNote" TEXT, "timeline" JSONB NOT NULL DEFAULT '[]',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS "MarketOrder_buyer_idx" ON "MarketOrder"("buyerClinicId");
CREATE INDEX IF NOT EXISTS "MarketOrder_seller_idx" ON "MarketOrder"("sellerClinicId");
CREATE INDEX IF NOT EXISTS "MarketOrder_status_idx" ON "MarketOrder"("status");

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
CREATE INDEX IF NOT EXISTS "MarketJobOpening_clinic_idx" ON "MarketJobOpening"("clinicId");

ALTER TABLE "MarketListing" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketOrder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketJobProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketJobOpening" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "MarketListing", "MarketOrder", "MarketJobProfile", "MarketJobOpening" FROM anon, authenticated;
