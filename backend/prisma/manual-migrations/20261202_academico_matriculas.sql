CREATE TABLE IF NOT EXISTS "AcademicCourse" (
  "id" text PRIMARY KEY, "clinicId" text NOT NULL, "tenantId" text NOT NULL, "name" text NOT NULL,
  "category" text NOT NULL DEFAULT 'Especialização', "workloadHours" integer, "price" numeric(12,2) NOT NULL DEFAULT 0,
  "maxInstallments" integer NOT NULL DEFAULT 12, "description" text, "isActive" boolean NOT NULL DEFAULT true,
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS "AcademicCourse_clinicId_isActive_idx" ON "AcademicCourse"("clinicId","isActive");
CREATE TABLE IF NOT EXISTS "AcademicEnrollment" (
  "id" text PRIMARY KEY, "clinicId" text NOT NULL, "tenantId" text NOT NULL,
  "courseId" text NOT NULL REFERENCES "AcademicCourse"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  "courseName" text NOT NULL, "workloadHours" integer, "cohort" text, "studentName" text NOT NULL, "cpf" text NOT NULL,
  "rg" text, "email" text, "phone" text, "birthDate" date, "address" text, "city" text, "state" text,
  "grossAmount" numeric(12,2) NOT NULL, "discountAmount" numeric(12,2) NOT NULL DEFAULT 0, "totalAmount" numeric(12,2) NOT NULL,
  "entryAmount" numeric(12,2) NOT NULL DEFAULT 0, "installmentsCount" integer NOT NULL DEFAULT 1, "paymentMethod" text NOT NULL DEFAULT 'Boleto',
  "status" text NOT NULL DEFAULT 'ACTIVE', "notes" text, "createdById" text,
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS "AcademicEnrollment_clinicId_status_idx" ON "AcademicEnrollment"("clinicId","status");
CREATE INDEX IF NOT EXISTS "AcademicEnrollment_courseId_idx" ON "AcademicEnrollment"("courseId");
CREATE TABLE IF NOT EXISTS "AcademicInstallment" (
  "id" text PRIMARY KEY, "enrollmentId" text NOT NULL REFERENCES "AcademicEnrollment"("id") ON UPDATE CASCADE ON DELETE CASCADE,
  "clinicId" text NOT NULL, "tenantId" text NOT NULL, "number" integer NOT NULL, "amount" numeric(12,2) NOT NULL, "dueDate" date NOT NULL,
  "status" text NOT NULL DEFAULT 'PENDING', "financialEntryId" text, "bankSlipUrl" text, "paidAt" timestamp(3),
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS "AcademicInstallment_enrollmentId_idx" ON "AcademicInstallment"("enrollmentId");
CREATE INDEX IF NOT EXISTS "AcademicInstallment_clinicId_status_idx" ON "AcademicInstallment"("clinicId","status");
