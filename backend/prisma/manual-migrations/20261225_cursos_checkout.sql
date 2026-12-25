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
