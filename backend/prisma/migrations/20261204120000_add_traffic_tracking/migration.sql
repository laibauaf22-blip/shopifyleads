-- Traffic tracking: visitor sessions (source / country / device), per-page time, click events.

-- AlterTable: extend existing page_views with the session link + time spent on the page
ALTER TABLE "page_views" ADD COLUMN IF NOT EXISTS "sessionId" TEXT;
ALTER TABLE "page_views" ADD COLUMN IF NOT EXISTS "durationSec" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE IF NOT EXISTS "visitor_sessions" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "userId" INTEGER,
    "source" TEXT NOT NULL DEFAULT 'direct',
    "medium" TEXT NOT NULL DEFAULT 'none',
    "campaign" TEXT,
    "referrer" TEXT,
    "landingPath" TEXT NOT NULL DEFAULT '/',
    "country" TEXT,
    "countryName" TEXT,
    "device" TEXT,
    "browser" TEXT,
    "os" TEXT,
    "pageCount" INTEGER NOT NULL DEFAULT 0,
    "eventCount" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tracked_events" (
    "id" SERIAL NOT NULL,
    "sessionId" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "userId" INTEGER,
    "type" TEXT NOT NULL,
    "label" TEXT,
    "path" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tracked_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "page_views_sessionId_idx" ON "page_views"("sessionId");
CREATE INDEX IF NOT EXISTS "visitor_sessions_startedAt_idx" ON "visitor_sessions"("startedAt");
CREATE INDEX IF NOT EXISTS "visitor_sessions_lastSeenAt_idx" ON "visitor_sessions"("lastSeenAt");
CREATE INDEX IF NOT EXISTS "visitor_sessions_visitorId_idx" ON "visitor_sessions"("visitorId");
CREATE INDEX IF NOT EXISTS "visitor_sessions_userId_idx" ON "visitor_sessions"("userId");
CREATE INDEX IF NOT EXISTS "tracked_events_sessionId_createdAt_idx" ON "tracked_events"("sessionId", "createdAt");
CREATE INDEX IF NOT EXISTS "tracked_events_createdAt_idx" ON "tracked_events"("createdAt");