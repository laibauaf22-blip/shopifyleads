-- CreateTable
CREATE TABLE "guest_preview_searches" (
    "id" TEXT NOT NULL,
    "guestId" TEXT NOT NULL,
    "ip" TEXT,
    "userAgent" TEXT,
    "pageUrl" TEXT,
    "query" TEXT,
    "countryCode" TEXT,
    "countryName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'running',
    "leadsFound" INTEGER NOT NULL DEFAULT 0,
    "leads" JSONB,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "guest_preview_searches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "guest_preview_searches_createdAt_idx" ON "guest_preview_searches"("createdAt");

-- CreateIndex
CREATE INDEX "guest_preview_searches_guestId_idx" ON "guest_preview_searches"("guestId");