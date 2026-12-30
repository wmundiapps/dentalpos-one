-- Item 11 do playbook de reaproveitar (wmundiapps/ifaco): trava de conflito de horário no próprio banco.
-- Hoje o choque de horário do mesmo profissional só é conferido em código (appointmentController.ts);
-- dois cliques ao mesmo tempo (ou duas abas) podem passar pela checagem de aplicação e criar dois
-- agendamentos sobrepostos. Esta constraint impede isso mesmo nesse caso, no banco.
-- Mesma regra que o código já usa: agendamento CANCELLED não conta como choque (NO_SHOW conta, como hoje).
-- Rodar no editor SQL do projeto DentalPos One (lfeqfzvmasqnnmqvkjyg). Confira o nome do projeto no canto da tela.
CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'appointment_sem_sobreposicao_por_profissional') THEN
    ALTER TABLE "Appointment"
      ADD CONSTRAINT appointment_sem_sobreposicao_por_profissional
      EXCLUDE USING gist (
        "doctorId" WITH =,
        tsrange("scheduledAt", "scheduledAt" + ("durationMinutes" || ' minutes')::interval) WITH &&
      )
      WHERE (status <> 'CANCELLED');
  END IF;
END $$;
