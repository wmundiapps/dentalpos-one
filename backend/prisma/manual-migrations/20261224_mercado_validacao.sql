-- Mercado: CPF/CNPJ, endereço e resultado da validação em currículos, vagas e anúncios. Só adiciona colunas.
ALTER TABLE "MarketJobProfile" ADD COLUMN IF NOT EXISTS "document" TEXT, ADD COLUMN IF NOT EXISTS "address" TEXT, ADD COLUMN IF NOT EXISTS "docCheck" TEXT;
ALTER TABLE "MarketJobOpening" ADD COLUMN IF NOT EXISTS "document" TEXT, ADD COLUMN IF NOT EXISTS "address" TEXT, ADD COLUMN IF NOT EXISTS "docCheck" TEXT;
ALTER TABLE "MarketListing" ADD COLUMN IF NOT EXISTS "document" TEXT, ADD COLUMN IF NOT EXISTS "address" TEXT, ADD COLUMN IF NOT EXISTS "docCheck" TEXT;
