-- Antirrobô no cadastro público (item 13 do playbook de reaproveitar, wmundiapps/ifaco).
-- Guarda cada tentativa de POST /billing/signup para contar contas por IP em 24h e auditar bloqueios.
-- Rodar no editor SQL do projeto DentalPos One (lfeqfzvmasqnnmqvkjyg). Confira o nome do projeto no canto da tela.
CREATE TABLE IF NOT EXISTS "PlatformSignupAttempt" (
  "id" TEXT PRIMARY KEY,
  "ip" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "outcome" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "PlatformSignupAttempt_ip_outcome_createdAt_idx" ON "PlatformSignupAttempt" ("ip", "outcome", "createdAt");

ALTER TABLE "PlatformSignupAttempt" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "PlatformSignupAttempt" FROM anon, authenticated;
