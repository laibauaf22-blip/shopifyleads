-- CreateTable
CREATE TABLE IF NOT EXISTS "team_performance_entries" (
    "id" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "entryDate" DATE NOT NULL,
    "usefulLeads" INTEGER NOT NULL DEFAULT 0,
    "meetings" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "updatedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "team_performance_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "team_performance_entries_entryDate_idx" ON "team_performance_entries"("entryDate");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "team_performance_entries_userId_entryDate_key" ON "team_performance_entries"("userId", "entryDate");