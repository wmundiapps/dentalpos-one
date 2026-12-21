-- Adicionais mensais do colaborador (assiduidade, insalubridade, ajuda de custo, bonificação).
-- Rodar no projeto DentalPos One (lfeqfzvmasqnnmqvkjyg). Só adiciona coluna; não apaga nada.
ALTER TABLE "HREmployee" ADD COLUMN IF NOT EXISTS "payExtras" JSONB;
