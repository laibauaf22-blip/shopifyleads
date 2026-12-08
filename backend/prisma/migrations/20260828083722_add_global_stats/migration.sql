-- CreateTable
CREATE TABLE "global_stats" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "totalSearches" INTEGER NOT NULL DEFAULT 0,
    "googleSearches" INTEGER NOT NULL DEFAULT 0,
    "catalogSearches" INTEGER NOT NULL DEFAULT 0,
    "totalLeads" INTEGER NOT NULL DEFAULT 0,
    "googleLeads" INTEGER NOT NULL DEFAULT 0,
    "catalogLeads" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "global_stats_pkey" PRIMARY KEY ("id")
);
