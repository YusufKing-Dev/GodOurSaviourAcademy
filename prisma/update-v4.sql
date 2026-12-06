-- God Our Saviour Academy: update v4
-- Adds the affective and psychomotor traits (with ratings) printed on result sheets.
-- Run ONCE in Supabase > SQL Editor of the GodOurSaviourAcademy project.
-- It only ADDS things and deletes nothing. Safe to run again.

-- 1. Kind of trait ----------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE "TraitKind" AS ENUM ('AFFECTIVE', 'PSYCHOMOTOR');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Tables -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Trait" (
  "id" TEXT NOT NULL,
  "kind" "TraitKind" NOT NULL,
  "name" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Trait_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "TraitRating" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "termId" TEXT NOT NULL,
  "traitId" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  CONSTRAINT "TraitRating_pkey" PRIMARY KEY ("id")
);

-- 3. Indexes --------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS "Trait_kind_name_key" ON "Trait"("kind", "name");
CREATE UNIQUE INDEX IF NOT EXISTS "TraitRating_studentId_termId_traitId_key" ON "TraitRating"("studentId", "termId", "traitId");
CREATE INDEX IF NOT EXISTS "TraitRating_termId_idx" ON "TraitRating"("termId");

-- 4. Links between tables ----------------------------------------------------------------
DO $$ BEGIN
  ALTER TABLE "TraitRating" ADD CONSTRAINT "TraitRating_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "TraitRating" ADD CONSTRAINT "TraitRating_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "TraitRating" ADD CONSTRAINT "TraitRating_traitId_fkey" FOREIGN KEY ("traitId") REFERENCES "Trait"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 5. The school's starting traits (you can change them later in Admin > Report traits) ---
INSERT INTO "Trait" ("id", "kind", "name", "sortOrder") VALUES
  (gen_random_uuid()::text, 'AFFECTIVE', 'Punctuality', 1),
  (gen_random_uuid()::text, 'AFFECTIVE', 'Attendance', 2),
  (gen_random_uuid()::text, 'AFFECTIVE', 'Neatness', 3),
  (gen_random_uuid()::text, 'AFFECTIVE', 'Politeness', 4),
  (gen_random_uuid()::text, 'AFFECTIVE', 'Relationship with others', 5),
  (gen_random_uuid()::text, 'AFFECTIVE', 'Perseverance', 6),
  (gen_random_uuid()::text, 'PSYCHOMOTOR', 'Handwriting', 1),
  (gen_random_uuid()::text, 'PSYCHOMOTOR', 'Games', 2),
  (gen_random_uuid()::text, 'PSYCHOMOTOR', 'Sports', 3),
  (gen_random_uuid()::text, 'PSYCHOMOTOR', 'Drawing & Painting', 4),
  (gen_random_uuid()::text, 'PSYCHOMOTOR', 'Craft', 5),
  (gen_random_uuid()::text, 'PSYCHOMOTOR', 'Musical skills', 6)
ON CONFLICT ("kind", "name") DO NOTHING;

-- 6. Lock the new tables against the public Supabase API ------------------------------------
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;

-- 7. Check: should list 12 traits -----------------------------------------------------------
SELECT "kind", "name", "sortOrder" FROM "Trait" ORDER BY "kind", "sortOrder";
