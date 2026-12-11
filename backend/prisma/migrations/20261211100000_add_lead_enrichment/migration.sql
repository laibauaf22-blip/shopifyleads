-- Phase 1: AI / library enrichment for Mature leads.
-- One row per lead; removed automatically when its lead is deleted.

-- CreateTable
CREATE TABLE "lead_enrichments" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "websiteDomain" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "address" JSONB,
    "companySocials" JSONB,
    "owner" JSONB,
    "employees" JSONB,
    "siteAudit" JSONB,
    "drawbacks" JSONB,
    "improvements" JSONB,
    "sources" JSONB,
    "confidence" INTEGER,
    "aiModel" TEXT,
    "tokensUsed" INTEGER,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lead_enrichments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lead_enrichments_leadId_key" ON "lead_enrichments"("leadId");

-- CreateIndex
CREATE INDEX "lead_enrichments_status_idx" ON "lead_enrichments"("status");

-- CreateIndex
CREATE INDEX "lead_enrichments_websiteDomain_idx" ON "lead_enrichments"("websiteDomain");

-- CreateIndex
CREATE INDEX "lead_enrichments_createdAt_idx" ON "lead_enrichments"("createdAt");

-- AddForeignKey
ALTER TABLE "lead_enrichments" ADD CONSTRAINT "lead_enrichments_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;