CREATE TABLE IF NOT EXISTS "EmailCampaign" (
  "id" TEXT PRIMARY KEY, "clinicId" TEXT NOT NULL, "tenantId" TEXT NOT NULL, "name" TEXT NOT NULL, "subject" TEXT NOT NULL, "body" TEXT NOT NULL,
  "audience" JSONB NOT NULL, "status" TEXT NOT NULL DEFAULT 'DRAFT', "batchSize" INTEGER NOT NULL DEFAULT 50, "total" INTEGER NOT NULL DEFAULT 0,
  "sent" INTEGER NOT NULL DEFAULT 0, "failed" INTEGER NOT NULL DEFAULT 0, "skipped" INTEGER NOT NULL DEFAULT 0, "createdById" TEXT,
  "startedAt" TIMESTAMP(3), "finishedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "EmailCampaign_clinicId_status_idx" ON "EmailCampaign"("clinicId","status");
CREATE TABLE IF NOT EXISTS "EmailCampaignRecipient" (
  "id" TEXT PRIMARY KEY, "campaignId" TEXT NOT NULL, "clinicId" TEXT NOT NULL, "patientId" TEXT, "email" TEXT NOT NULL, "name" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING', "error" TEXT, "sentAt" TIMESTAMP(3), "providerId" TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS "EmailCampaignRecipient_campaignId_email_key" ON "EmailCampaignRecipient"("campaignId","email");
CREATE INDEX IF NOT EXISTS "EmailCampaignRecipient_campaignId_status_idx" ON "EmailCampaignRecipient"("campaignId","status");
CREATE TABLE IF NOT EXISTS "EmailOptOut" (
  "id" TEXT PRIMARY KEY, "clinicId" TEXT NOT NULL, "email" TEXT NOT NULL, "source" TEXT NOT NULL DEFAULT 'LINK', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "EmailOptOut_clinicId_email_key" ON "EmailOptOut"("clinicId","email");
ALTER TABLE "EmailCampaign" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailCampaignRecipient" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailOptOut" ENABLE ROW LEVEL SECURITY;
