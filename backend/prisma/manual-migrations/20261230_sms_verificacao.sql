-- Verificação por SMS (item 10 do playbook de reaproveitar, wmundiapps/ifaco): código de 6 dígitos
-- enviado pelo gateway Comtele e conferido contra o hash guardado aqui (nunca o código em texto puro).
-- Rodar no editor SQL do projeto DentalPos One (lfeqfzvmasqnnmqvkjyg). Confira o nome do projeto no canto da tela.
CREATE TABLE IF NOT EXISTS "SmsVerificacao" (
  "id" TEXT PRIMARY KEY,
  "telefone" TEXT NOT NULL,
  "codigoHash" TEXT NOT NULL,
  "tentativas" INTEGER NOT NULL DEFAULT 0,
  "expiraEm" TIMESTAMP(3) NOT NULL,
  "usadoEm" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "SmsVerificacao_telefone_createdAt_idx" ON "SmsVerificacao" ("telefone", "createdAt");

ALTER TABLE "SmsVerificacao" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "SmsVerificacao" FROM anon, authenticated;
