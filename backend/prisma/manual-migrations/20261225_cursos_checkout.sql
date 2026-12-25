-- Cursos pagos com vitrine pública e checkout (25/12/2026). Rodar no projeto DentalPos One (lfeqfzvmasqnnmqvkjyg).
ALTER TABLE "AcademicCourse" ADD COLUMN IF NOT EXISTS "publicSale" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AcademicCourse" ADD COLUMN IF NOT EXISTS "headline" TEXT;
ALTER TABLE "AcademicCourse" ADD COLUMN IF NOT EXISTS "bannerUrl" TEXT;
ALTER TABLE "AcademicCourse" ADD COLUMN IF NOT EXISTS "checkoutUrl" TEXT;
ALTER TABLE "AcademicCourse" ADD COLUMN IF NOT EXISTS "accessUrl" TEXT;
CREATE TABLE IF NOT EXISTS "CourseOrder" (
  "id" TEXT PRIMARY KEY,
  "courseId" TEXT NOT NULL,
  "clinicId" TEXT NOT NULL,
  "buyerName" TEXT NOT NULL,
  "buyerEmail" TEXT NOT NULL,
  "buyerWhatsapp" TEXT,
  "buyerDocument" TEXT NOT NULL,
  "valueCents" INTEGER NOT NULL,
  "asaasPaymentId" TEXT,
  "source" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDENTE',
  "paidAt" TIMESTAMP(3),
  "accessSentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "CourseOrder_course_idx" ON "CourseOrder"("courseId","status");
CREATE INDEX IF NOT EXISTS "CourseOrder_payment_idx" ON "CourseOrder"("asaasPaymentId");
ALTER TABLE "CourseOrder" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "CourseOrder" FROM anon, authenticated;

-- Curso inicial: Recepção Inteligente (valor e carga horária ficam para editar na tela; não é vendido na vitrine até ligar "Vender na vitrine").
INSERT INTO "AcademicCourse" ("id","clinicId","tenantId","name","category","workloadHours","price","maxInstallments","description","isActive","createdAt","updatedAt")
SELECT 'curso_recepint_' || c.id, c.id, c."tenantId", 'Recepção Inteligente', 'Treinamento', NULL, 0, 1, 'Curso de capacitação de recepção para clínicas odontológicas.', true, now(), now()
FROM "Clinic" c
WHERE c.id IN ('cmu2rt54z0001nta95jn2544c','cmu3c94uw0001n3be855rxf1b')
  AND NOT EXISTS (SELECT 1 FROM "AcademicCourse" a WHERE a."clinicId" = c.id AND a.name = 'Recepção Inteligente');
