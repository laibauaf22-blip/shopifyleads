-- CreateTable
CREATE TABLE IF NOT EXISTS "queued_searches" (
    "id" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "jobId" TEXT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),

    CONSTRAINT "queued_searches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "queued_searches_status_createdAt_idx" ON "queued_searches"("status", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "queued_searches_userId_createdAt_idx" ON "queued_searches"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "queued_searches" ADD CONSTRAINT "queued_searches_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;