-- Agente de matrículas (etapa 1): base de conhecimento, modo teste, opt-out em todos os canais e etapas do contato.
-- Só acrescenta colunas com valor padrão; nada é apagado.
ALTER TABLE "BotSettings" ADD COLUMN "knowledge" TEXT NOT NULL DEFAULT '',
ADD COLUMN "testMode" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "testRecipients" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "optOutAllChannels" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "stages" TEXT[] DEFAULT ARRAY[]::TEXT[];
