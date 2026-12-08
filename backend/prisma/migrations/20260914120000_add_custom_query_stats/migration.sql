-- AlterTable
ALTER TABLE "global_stats" ADD COLUMN "customQuerySearches" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "global_stats" ADD COLUMN "customQueryLeads" INTEGER NOT NULL DEFAULT 0;