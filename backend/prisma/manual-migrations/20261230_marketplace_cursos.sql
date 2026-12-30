-- Marketplace de cursos (item 12 do playbook de reaproveitar, wmundiapps/ifaco).
-- Atrás da flag COURSES_ENABLED (default desligada) até o texto legal ser aprovado pelo Robson e pela Dra. Roberta.
-- Rodar no editor SQL do projeto DentalPos One (lfeqfzvmasqnnmqvkjyg). Confira o nome do projeto no canto da tela.

CREATE TABLE IF NOT EXISTS "Course" (
  "id" TEXT PRIMARY KEY,
  "instructorUserId" TEXT NOT NULL,
  "instructorClinicId" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "priceAmount" DECIMAL(12,2) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
  "rejectionReason" TEXT,
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "Course_status_idx" ON "Course" ("status");
CREATE INDEX IF NOT EXISTS "Course_instructorUserId_idx" ON "Course" ("instructorUserId");
CREATE INDEX IF NOT EXISTS "Course_tenantId_idx" ON "Course" ("tenantId");

CREATE TABLE IF NOT EXISTS "CourseLesson" (
  "id" TEXT PRIMARY KEY,
  "courseId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "youtubeId" TEXT NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "CourseLesson_courseId_order_idx" ON "CourseLesson" ("courseId", "order");

CREATE TABLE IF NOT EXISTS "CourseEnrollment" (
  "id" TEXT PRIMARY KEY,
  "courseId" TEXT NOT NULL,
  "studentUserId" TEXT NOT NULL,
  "studentClinicId" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "priceAmountPaid" DECIMAL(12,2) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDENTE',
  "asaasPaymentId" TEXT,
  "invoiceUrl" TEXT,
  "paidAt" TIMESTAMP(3),
  "refundableUntil" TIMESTAMP(3),
  "refundedAt" TIMESTAMP(3),
  "watchedAt" TIMESTAMP(3),
  "payoutStatus" TEXT NOT NULL DEFAULT 'RETIDO',
  "payoutAmount" DECIMAL(12,2) NOT NULL,
  "payoutReleaseAt" TIMESTAMP(3),
  "asaasTransferId" TEXT,
  "certificateIssuedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "CourseEnrollment_courseId_status_idx" ON "CourseEnrollment" ("courseId", "status");
CREATE INDEX IF NOT EXISTS "CourseEnrollment_studentUserId_idx" ON "CourseEnrollment" ("studentUserId");
CREATE INDEX IF NOT EXISTS "CourseEnrollment_payoutStatus_payoutReleaseAt_idx" ON "CourseEnrollment" ("payoutStatus", "payoutReleaseAt");

CREATE TABLE IF NOT EXISTS "CourseReview" (
  "id" TEXT PRIMARY KEY,
  "courseId" TEXT NOT NULL,
  "enrollmentId" TEXT NOT NULL UNIQUE,
  "studentUserId" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "comment" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "CourseReview_courseId_rating_idx" ON "CourseReview" ("courseId", "rating");

CREATE TABLE IF NOT EXISTS "CourseCertificate" (
  "id" TEXT PRIMARY KEY,
  "code" TEXT NOT NULL UNIQUE,
  "courseId" TEXT NOT NULL,
  "enrollmentId" TEXT NOT NULL UNIQUE,
  "studentName" TEXT NOT NULL,
  "courseTitle" TEXT NOT NULL,
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "CourseInstructorPayoutInfo" (
  "userId" TEXT PRIMARY KEY,
  "pixKey" TEXT NOT NULL,
  "pixKeyType" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT now()
);

ALTER TABLE "Course" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CourseLesson" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CourseEnrollment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CourseReview" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CourseCertificate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CourseInstructorPayoutInfo" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "Course", "CourseLesson", "CourseEnrollment", "CourseReview", "CourseCertificate", "CourseInstructorPayoutInfo" FROM anon, authenticated;
