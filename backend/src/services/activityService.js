import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';

// User-activity tracking storage + reporting (admin "User Activity" panel).
// Uses raw SQL on purpose so it works even before `prisma generate` is run.
// All stored timestamps are UTC (same convention Prisma uses), hence the
// `(NOW() AT TIME ZONE 'UTC')` everywhere instead of plain NOW().

const REPORT_TZ = 'Asia/Karachi';
const ONLINE_WINDOW_SECONDS = 150; // hidden tabs only beat ~1/min
const LEFT_AFTER_SEARCH_SECONDS = 60;
const EVENT_RETENTION_DAYS = 90;
const MAX_SECONDS = 172800;

const ALLOWED_EVENTS = new Set(['tab_hidden', 'tab_visible', 'closed']);
const SESSION_ID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

let readyPromise = null;

function ensureTables() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "activity_sessions" (
          "id" TEXT NOT NULL,
          "userId" INTEGER NOT NULL,
          "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "endedAt" TIMESTAMP(3),
          "activeSeconds" INTEGER NOT NULL DEFAULT 0,
          "idleSeconds" INTEGER NOT NULL DEFAULT 0,
          "hiddenSeconds" INTEGER NOT NULL DEFAULT 0,
          "tabSwitches" INTEGER NOT NULL DEFAULT 0,
          CONSTRAINT "activity_sessions_pkey" PRIMARY KEY ("id")
        )`);
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "activity_events" (
          "id" SERIAL NOT NULL,
          "userId" INTEGER NOT NULL,
          "sessionId" TEXT NOT NULL,
          "type" TEXT NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "activity_events_pkey" PRIMARY KEY ("id")
        )`);
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "activity_sessions_userId_startedAt_idx" ON "activity_sessions"("userId", "startedAt")`
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "activity_sessions_startedAt_idx" ON "activity_sessions"("startedAt")`
      );
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "activity_events_userId_createdAt_idx" ON "activity_events"("userId", "createdAt")`
      );
      // Housekeeping: events are only needed for the "left after search"
      // check, so old ones are pruned (session totals are kept forever).
      prisma
        .$executeRawUnsafe(
          `DELETE FROM "activity_events" WHERE "createdAt" < (NOW() AT TIME ZONE 'UTC') - INTERVAL '${EVENT_RETENTION_DAYS} days'`
        )
        .catch((err) => logger.warn(`activity_events cleanup failed: ${err.message}`));
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

function clampInt(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, MAX_SECONDS);
}

// Validates + stores one heartbeat/event from the browser. Cumulative
// counters are merged with GREATEST() so out-of-order or repeated packets
// can never make a total go down. Each counter is also capped at
// (seconds since the session started + 120s) so a tampered client can't
// inflate its own numbers beyond what real elapsed time allows.
export async function recordActivity(userId, body = {}) {
  const sessionId = String(body.sessionId || '');
  if (!SESSION_ID_REGEX.test(sessionId)) return false;
  await ensureTables();

  const active = clampInt(body.activeSec);
  const idle = clampInt(body.idleSec);
  const hidden = clampInt(body.hiddenSec);
  const switches = clampInt(body.tabSwitches);
  const final = body.final === true;

  await prisma.$executeRawUnsafe(
    `INSERT INTO "activity_sessions"
       ("id","userId","startedAt","lastSeenAt","endedAt","activeSeconds","idleSeconds","hiddenSeconds","tabSwitches")
     VALUES ($1,$2,(NOW() AT TIME ZONE 'UTC'),(NOW() AT TIME ZONE 'UTC'),
             CASE WHEN $3::boolean THEN (NOW() AT TIME ZONE 'UTC') ELSE NULL END,
             LEAST($4::int,120), LEAST($5::int,120), LEAST($6::int,120), LEAST($7::int,120))
     ON CONFLICT ("id") DO UPDATE SET
       "lastSeenAt" = (NOW() AT TIME ZONE 'UTC'),
       "endedAt" = CASE WHEN $3::boolean THEN (NOW() AT TIME ZONE 'UTC') ELSE "activity_sessions"."endedAt" END,
       "activeSeconds" = LEAST(GREATEST("activity_sessions"."activeSeconds", $4::int),
                               (EXTRACT(EPOCH FROM ((NOW() AT TIME ZONE 'UTC') - "activity_sessions"."startedAt")))::int + 120),
       "idleSeconds" = LEAST(GREATEST("activity_sessions"."idleSeconds", $5::int),
                             (EXTRACT(EPOCH FROM ((NOW() AT TIME ZONE 'UTC') - "activity_sessions"."startedAt")))::int + 120),
       "hiddenSeconds" = LEAST(GREATEST("activity_sessions"."hiddenSeconds", $6::int),
                               (EXTRACT(EPOCH FROM ((NOW() AT TIME ZONE 'UTC') - "activity_sessions"."startedAt")))::int + 120),
       "tabSwitches" = GREATEST("activity_sessions"."tabSwitches", $7::int)
     WHERE "activity_sessions"."userId" = $2`,
    sessionId,
    userId,
    final,
    active,
    idle,
    hidden,
    switches
  );

  if (body.event && ALLOWED_EVENTS.has(body.event)) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "activity_events" ("userId","sessionId","type","createdAt") VALUES ($1,$2,$3,(NOW() AT TIME ZONE 'UTC'))`,
      userId,
      sessionId,
      body.event
    );
  }
  return true;
}

// Per-user + per-day activity for [start, end]. A session is attributed to
// the day/range it STARTED in (the browser rotates sessions hourly, so the
// error is at most ~1 hour around midnight).
export async function getActivityReport(start, end) {
  await ensureTables();

  const [userRows, searchRows, leftRows, dailyRows] = await Promise.all([
    prisma.$queryRawUnsafe(
      `SELECT "userId",
              COALESCE(SUM("activeSeconds"),0)::int AS active,
              COALESCE(SUM("idleSeconds"),0)::int AS idle,
              COALESCE(SUM("hiddenSeconds"),0)::int AS hidden,
              COALESCE(SUM("tabSwitches"),0)::int AS switches,
              COUNT(*)::int AS sessions,
              MAX("lastSeenAt") AS "lastSeenAt",
              BOOL_OR("endedAt" IS NULL AND "lastSeenAt" > (NOW() AT TIME ZONE 'UTC') - INTERVAL '${ONLINE_WINDOW_SECONDS} seconds') AS online
         FROM "activity_sessions"
        WHERE "startedAt" >= $1 AND "startedAt" <= $2
        GROUP BY "userId"`,
      start,
      end
    ),
    prisma.$queryRawUnsafe(
      `SELECT "userId", COUNT(*)::int AS searches
         FROM "jobs" WHERE "createdAt" >= $1 AND "createdAt" <= $2
        GROUP BY "userId"`,
      start,
      end
    ),
    prisma.$queryRawUnsafe(
      `SELECT j."userId", COUNT(*)::int AS left_count
         FROM "jobs" j
        WHERE j."createdAt" >= $1 AND j."createdAt" <= $2
          AND EXISTS (
            SELECT 1 FROM "activity_events" e
             WHERE e."userId" = j."userId"
               AND e."type" IN ('tab_hidden','closed')
               AND e."createdAt" >= j."createdAt"
               AND e."createdAt" <= j."createdAt" + INTERVAL '${LEFT_AFTER_SEARCH_SECONDS} seconds')
        GROUP BY j."userId"`,
      start,
      end
    ),
    prisma.$queryRawUnsafe(
      `SELECT to_char(("startedAt" AT TIME ZONE 'UTC') AT TIME ZONE '${REPORT_TZ}', 'YYYY-MM-DD') AS day,
              COALESCE(SUM("activeSeconds"),0)::int AS active,
              COALESCE(SUM("idleSeconds"),0)::int AS idle,
              COALESCE(SUM("hiddenSeconds"),0)::int AS hidden,
              COUNT(DISTINCT "userId")::int AS users
         FROM "activity_sessions"
        WHERE "startedAt" >= $1 AND "startedAt" <= $2
        GROUP BY day ORDER BY day ASC`,
      start,
      end
    ),
  ]);

  const searchMap = new Map(searchRows.map((r) => [r.userId, r.searches]));
  const leftMap = new Map(leftRows.map((r) => [r.userId, r.left_count]));
  const userIds = Array.from(new Set([...userRows.map((r) => r.userId), ...searchRows.map((r) => r.userId)]));
  const users = userIds.length
    ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, name: true } })
    : [];
  const userMap = new Map(users.map((u) => [u.id, u]));
  const actMap = new Map(userRows.map((r) => [r.userId, r]));

  const rows = userIds.map((id) => {
    const a = actMap.get(id) || {};
    const u = userMap.get(id) || {};
    const searches = searchMap.get(id) || 0;
    const leftAfter = Math.min(leftMap.get(id) || 0, searches);
    return {
      userId: id,
      email: u.email || `user #${id}`,
      name: u.name || null,
      activeSeconds: a.active || 0,
      idleSeconds: a.idle || 0,
      hiddenSeconds: a.hidden || 0,
      screenSeconds: (a.active || 0) + (a.idle || 0),
      tabSwitches: a.switches || 0,
      sessions: a.sessions || 0,
      searches,
      leftAfterSearch: leftAfter,
      stayedAfterSearch: searches - leftAfter,
      lastSeenAt: a.lastSeenAt || null,
      online: !!a.online,
    };
  });
  rows.sort((x, y) => y.screenSeconds - x.screenSeconds || y.searches - x.searches);

  const totals = rows.reduce(
    (t, r) => ({
      activeSeconds: t.activeSeconds + r.activeSeconds,
      idleSeconds: t.idleSeconds + r.idleSeconds,
      hiddenSeconds: t.hiddenSeconds + r.hiddenSeconds,
      screenSeconds: t.screenSeconds + r.screenSeconds,
      tabSwitches: t.tabSwitches + r.tabSwitches,
      searches: t.searches + r.searches,
      leftAfterSearch: t.leftAfterSearch + r.leftAfterSearch,
      onlineNow: t.onlineNow + (r.online ? 1 : 0),
    }),
    { activeSeconds: 0, idleSeconds: 0, hiddenSeconds: 0, screenSeconds: 0, tabSwitches: 0, searches: 0, leftAfterSearch: 0, onlineNow: 0 }
  );

  return { rows, totals, daily: dailyRows };
}

// Screen-time trend for the admin chart: all users combined, bucketed by
// day / week (Monday start) / month in Pakistan time. Independent of the
// dashboard's Today/Week/Month tab: daily = last 30 days, weekly = last 12
// weeks, monthly = last 12 months. Buckets with no activity are omitted.
export async function getActivityTrend(granularity = 'day') {
  const unit = granularity === 'week' ? 'week' : granularity === 'month' ? 'month' : 'day';
  await ensureTables();

  const now = new Date();
  let start;
  if (unit === 'day') {
    start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  } else if (unit === 'week') {
    start = new Date(now.getTime() - 12 * 7 * 24 * 60 * 60 * 1000);
  } else {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  }

  // `unit` is whitelisted above, so inlining it into the SQL is safe.
  const rows = await prisma.$queryRawUnsafe(
    `SELECT to_char(date_trunc('${unit}', ("startedAt" AT TIME ZONE 'UTC') AT TIME ZONE '${REPORT_TZ}'), 'YYYY-MM-DD') AS bucket,
            COALESCE(SUM("activeSeconds"),0)::int AS active,
            COALESCE(SUM("idleSeconds"),0)::int AS idle,
            COALESCE(SUM("hiddenSeconds"),0)::int AS hidden,
            COUNT(DISTINCT "userId")::int AS users
       FROM "activity_sessions"
      WHERE "startedAt" >= $1 AND "startedAt" <= $2
      GROUP BY bucket ORDER BY bucket ASC`,
    start,
    now
  );

  return { granularity: unit, rows };
}

export default { recordActivity, getActivityReport, getActivityTrend };