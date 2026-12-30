-- Antirrobô do cadastro (30/12/2026): índice para contar cadastros por IP em 24 h.
-- Rodar no projeto DentalPos One (lfeqfzvmasqnnmqvkjyg). Seguro repetir (IF NOT EXISTS). Não apaga nem altera dados.
create index if not exists "AuditLog_action_ipAddress_createdAt_idx" on "AuditLog" ("action", "ipAddress", "createdAt");

-- Conferência: deve devolver 1 linha.
select indexname from pg_indexes where tablename = 'AuditLog' and indexname = 'AuditLog_action_ipAddress_createdAt_idx';
