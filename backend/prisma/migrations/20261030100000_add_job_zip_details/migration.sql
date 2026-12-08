-- AlterTable: query details + per-ZIP outcome for the Progress Report detail view
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "zipCodes" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "zipResults" JSONB;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "customQuery" TEXT;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "rawQuery" TEXT;