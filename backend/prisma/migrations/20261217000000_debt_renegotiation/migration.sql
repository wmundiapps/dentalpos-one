CREATE TABLE IF NOT EXISTS "DebtRenegotiation" (
  "id" TEXT PRIMARY KEY,
  "clinicId" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "contractDate" DATE NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "principal" DECIMAL(12,2) NOT NULL,
  "charges" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "total" DECIMAL(12,2) NOT NULL,
  "paymentMethod" TEXT NOT NULL,
  "snapshot" JSONB NOT NULL,
  "oldEntryIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "newEntryIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "signedName" TEXT,
  "signedMime" TEXT,
  "signedData" TEXT,
  "signedAt" TIMESTAMP(3),
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "DebtRenegotiation_clinicId_patientId_idx" ON "DebtRenegotiation"("clinicId","patientId");
ALTER TABLE "DebtRenegotiation" ENABLE ROW LEVEL SECURITY;
