-- God Our Saviour Academy: update v3
-- Adds teacher attendance, student fees, payments, receipts.
-- Run ONCE in Supabase > SQL Editor. It only ADDS things and deletes nothing.
-- It is safe to run again: anything that already exists is skipped.

-- 1. Payment status type -------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE "PaymentStatus" AS ENUM ('ACTIVE', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Tables -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "TeacherAttendance" (
  "id" TEXT NOT NULL,
  "teacherId" TEXT NOT NULL,
  "branchId" TEXT NOT NULL,
  "date" DATE NOT NULL,
  "status" "AttendanceStatus" NOT NULL,
  "arrivalTime" TEXT,
  "note" TEXT,
  "recordedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TeacherAttendance_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "StudentFee" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "termId" TEXT NOT NULL,
  "classId" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentFee_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Payment" (
  "id" TEXT NOT NULL,
  "receiptNo" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "branchId" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "method" TEXT NOT NULL,
  "reference" TEXT,
  "note" TEXT,
  "paidAt" DATE NOT NULL,
  "status" "PaymentStatus" NOT NULL DEFAULT 'ACTIVE',
  "cancelReason" TEXT,
  "cancelledAt" TIMESTAMP(3),
  "cancelledBy" TEXT,
  "recordedBy" TEXT,
  "studentName" TEXT NOT NULL,
  "admissionNo" TEXT NOT NULL,
  "className" TEXT NOT NULL,
  "branchName" TEXT NOT NULL,
  "balanceAfter" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PaymentAllocation" (
  "id" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "termId" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  CONSTRAINT "PaymentAllocation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ReceiptCounter" (
  "year" INTEGER NOT NULL,
  "last" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "ReceiptCounter_pkey" PRIMARY KEY ("year")
);

-- 3. Indexes ------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS "TeacherAttendance_teacherId_branchId_date_key" ON "TeacherAttendance"("teacherId", "branchId", "date");
CREATE INDEX IF NOT EXISTS "TeacherAttendance_branchId_date_idx" ON "TeacherAttendance"("branchId", "date");
CREATE INDEX IF NOT EXISTS "TeacherAttendance_date_idx" ON "TeacherAttendance"("date");

CREATE UNIQUE INDEX IF NOT EXISTS "StudentFee_studentId_termId_key" ON "StudentFee"("studentId", "termId");
CREATE INDEX IF NOT EXISTS "StudentFee_termId_classId_idx" ON "StudentFee"("termId", "classId");

CREATE UNIQUE INDEX IF NOT EXISTS "Payment_receiptNo_key" ON "Payment"("receiptNo");
CREATE INDEX IF NOT EXISTS "Payment_studentId_idx" ON "Payment"("studentId");
CREATE INDEX IF NOT EXISTS "Payment_branchId_paidAt_idx" ON "Payment"("branchId", "paidAt");

CREATE INDEX IF NOT EXISTS "PaymentAllocation_paymentId_idx" ON "PaymentAllocation"("paymentId");
CREATE INDEX IF NOT EXISTS "PaymentAllocation_termId_idx" ON "PaymentAllocation"("termId");

-- 4. Links between tables -------------------------------------------------------
DO $$ BEGIN
  ALTER TABLE "TeacherAttendance" ADD CONSTRAINT "TeacherAttendance_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "TeacherAttendance" ADD CONSTRAINT "TeacherAttendance_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "StudentFee" ADD CONSTRAINT "StudentFee_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "StudentFee" ADD CONSTRAINT "StudentFee_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "Payment" ADD CONSTRAINT "Payment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "Payment" ADD CONSTRAINT "Payment_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 5. Check: this should list the five new tables --------------------------------
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('TeacherAttendance', 'StudentFee', 'Payment', 'PaymentAllocation', 'ReceiptCounter')
ORDER BY table_name;

-- 6. Lock the tables against the public Supabase API --------------------------------
-- The website talks to the database directly (not through the Supabase API), so it keeps
-- working. This only stops anyone using the public "anon" key from reading the tables.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;
