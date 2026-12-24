-- Mercado: currículo por emprego ou diária, com área de atuação (única parte exposta). Só adiciona colunas.
ALTER TABLE "MarketJobProfile" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'EMPREGO';
ALTER TABLE "MarketJobProfile" ADD COLUMN IF NOT EXISTS "areas" TEXT;
ALTER TABLE "MarketJobProfile" ADD COLUMN IF NOT EXISTS "dailyRateCents" INTEGER;
