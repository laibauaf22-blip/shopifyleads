import pkg from '@prisma/client';
import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';

const { Prisma } = pkg;

// Rolling windows (simple + unambiguous for an admin looking at "last X").
const RANGE_MS = {
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
  month: 30 * 24 * 60 * 60 * 1000,
  year: 365 * 24 * 60 * 60 * 1000,
};

function resolveSince(range) {
  if (range === 'all') return new Date(0);
  return new Date(Date.now() - (RANGE_MS[range] || RANGE_MS.week));
}

// Whitelisted columns that may be grouped on (never interpolate user input).
const GROUP_COLUMNS = {
  country: '"countryName"',
  device: 'device',
  browser: 'browser',
  os: 'os',
};

async function groupSessions(columnKey, since, limit = 10) {
  const col = Prisma.raw(GROUP_COLUMNS[columnKey]);
  return prisma.$queryRaw`
    SELECT COALESCE(${col}, 'Unknown') AS label,
      COUNT(*)::int AS sessions,
      COUNT(DISTINCT "visitorId")::int AS visitors
    FROM visitor_sessions
    WHERE "startedAt" >= ${since}
    GROUP BY 1
    ORDER BY sessions DESC
    LIMIT ${limit}
  `;
}

// GET /api/admin/traffic/overview?range=day|week|month|year|all
export async function getTrafficOverview(req, res) {
  try {
    const range = ['day', 'week', 'month', 'year', 'all'].includes(req.query.range) ? req.query.range : 'week';
    const since = resolveSince(range);
    const granularity = range === 'day' ? 'hour' : 'day';

    const [
      totalsRows,
      liveRows,
      sources,
      countries,
      devices,
      browsers,
      oses,
      topPages,
      landingPages,
      topClicks,
      trend,
    ] = await Promise.all([
      prisma.$queryRaw`
        SELECT COUNT(*)::int AS sessions,
          COUNT(DISTINCT "visitorId")::int AS visitors,
          COALESCE(SUM("pageCount"), 0)::int AS pageviews,
          COUNT(*) FILTER (WHERE "pageCount" <= 1 AND "eventCount" = 0)::int AS bounces,
          COUNT(*) FILTER (WHERE "userId" IS NOT NULL)::int AS "loggedInSessions",
          COALESCE(AVG(EXTRACT(EPOCH FROM ("lastSeenAt" - "startedAt"))), 0)::int AS "avgSessionSec"
        FROM visitor_sessions
        WHERE "startedAt" >= ${since}
      `,
      prisma.$queryRaw`
        SELECT COUNT(*)::int AS live FROM visitor_sessions
        WHERE "lastSeenAt" >= ${new Date(Date.now() - 5 * 60 * 1000)}
      `,
      prisma.$queryRaw`
        SELECT source, medium,
          COUNT(*)::int AS sessions,
          COUNT(DISTINCT "visitorId")::int AS visitors
        FROM visitor_sessions
        WHERE "startedAt" >= ${since}
        GROUP BY source, medium
        ORDER BY sessions DESC
        LIMIT 12
      `,
      groupSessions('country', since, 12),
      groupSessions('device', since, 6),
      groupSessions('browser', since, 6),
      groupSessions('os', since, 6),
      prisma.$queryRaw`
        SELECT path,
          COUNT(*)::int AS views,
          COUNT(DISTINCT COALESCE("sessionId", id))::int AS sessions,
          COALESCE(AVG(NULLIF("durationSec", 0)), 0)::int AS "avgSec"
        FROM page_views
        WHERE "createdAt" >= ${since}
        GROUP BY path
        ORDER BY views DESC
        LIMIT 15
      `,
      prisma.$queryRaw`
        SELECT "landingPath" AS path,
          COUNT(*)::int AS sessions,
          COUNT(*) FILTER (WHERE "pageCount" <= 1 AND "eventCount" = 0)::int AS bounces
        FROM visitor_sessions
        WHERE "startedAt" >= ${since}
        GROUP BY "landingPath"
        ORDER BY sessions DESC
        LIMIT 10
      `,
      prisma.$queryRaw`
        SELECT label, COUNT(*)::int AS clicks
        FROM tracked_events
        WHERE "createdAt" >= ${since} AND type = 'click'
        GROUP BY label
        ORDER BY clicks DESC
        LIMIT 10
      `,
      prisma.$queryRaw`
        SELECT date_trunc(${granularity}, "startedAt") AS bucket,
          COUNT(*)::int AS sessions,
          COUNT(DISTINCT "visitorId")::int AS visitors,
          COALESCE(SUM("pageCount"), 0)::int AS pageviews
        FROM visitor_sessions
        WHERE "startedAt" >= ${since}
        GROUP BY bucket
        ORDER BY bucket ASC
      `,
    ]);

    const t = totalsRows[0] || {};
    return res.json({
      range,
      granularity,
      totals: {
        sessions: t.sessions || 0,
        visitors: t.visitors || 0,
        pageviews: t.pageviews || 0,
        bounceRate: t.sessions ? Math.round((t.bounces / t.sessions) * 100) : 0,
        loggedInSessions: t.loggedInSessions || 0,
        avgSessionSec: t.avgSessionSec || 0,
        liveNow: (liveRows[0] && liveRows[0].live) || 0,
      },
      sources,
      countries,
      devices,
      browsers,
      oses,
      topPages,
      landingPages: landingPages.map((r) => ({
        path: r.path,
        sessions: r.sessions,
        bounceRate: r.sessions ? Math.round((r.bounces / r.sessions) * 100) : 0,
      })),
      topClicks,
      trend,
    });
  } catch (err) {
    logger.error('getTrafficOverview error:', err);
    return res.status(500).json({ error: 'Failed to load traffic overview.' });
  }
}

function durationOf(s) {
  return Math.max(0, Math.round((new Date(s.lastSeenAt) - new Date(s.startedAt)) / 1000));
}

// GET /api/admin/traffic/sessions?range=&q=&visitor=all|guest|user&page=&limit=
export async function listTrafficSessions(req, res) {
  try {
    const range = ['day', 'week', 'month', 'year', 'all'].includes(req.query.range) ? req.query.range : 'week';
    const since = resolveSince(range);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    const visitor = req.query.visitor;

    const where = { startedAt: { gte: since } };
    if (visitor === 'guest') where.userId = null;
    if (visitor === 'user') where.userId = { not: null };

    if (q) {
      const matchedUsers = await prisma.user.findMany({
        where: { OR: [{ email: { contains: q, mode: 'insensitive' } }, { name: { contains: q, mode: 'insensitive' } }] },
        select: { id: true },
        take: 50,
      });
      where.OR = [
        { visitorId: { contains: q } },
        { countryName: { contains: q, mode: 'insensitive' } },
        { source: { contains: q, mode: 'insensitive' } },
        { landingPath: { contains: q, mode: 'insensitive' } },
        ...(matchedUsers.length ? [{ userId: { in: matchedUsers.map((u) => u.id) } }] : []),
      ];
    }

    const [total, rows] = await Promise.all([
      prisma.visitorSession.count({ where }),
      prisma.visitorSession.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const userIds = [...new Set(rows.map((r) => r.userId).filter(Boolean))];
    const users = userIds.length
      ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, name: true } })
      : [];
    const byId = new Map(users.map((u) => [u.id, u]));

    return res.json({
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      sessions: rows.map((r) => ({
        id: r.id,
        visitorId: r.visitorId,
        userId: r.userId,
        userEmail: r.userId ? (byId.get(r.userId) || {}).email || null : null,
        userName: r.userId ? (byId.get(r.userId) || {}).name || null : null,
        source: r.source,
        medium: r.medium,
        campaign: r.campaign,
        country: r.country,
        countryName: r.countryName,
        device: r.device,
        browser: r.browser,
        os: r.os,
        landingPath: r.landingPath,
        pageCount: r.pageCount,
        eventCount: r.eventCount,
        startedAt: r.startedAt,
        lastSeenAt: r.lastSeenAt,
        durationSec: durationOf(r),
      })),
    });
  } catch (err) {
    logger.error('listTrafficSessions error:', err);
    return res.status(500).json({ error: 'Failed to load sessions.' });
  }
}

// GET /api/admin/traffic/sessions/:id  -> full step-by-step timeline of one visit
export async function getTrafficSession(req, res) {
  try {
    const session = await prisma.visitorSession.findUnique({ where: { id: String(req.params.id) } });
    if (!session) return res.status(404).json({ error: 'Session not found.' });

    const [pageViews, events, visitorSessions, user] = await Promise.all([
      prisma.pageView.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: 'asc' } }),
      prisma.trackedEvent.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: 'asc' }, take: 500 }),
      prisma.visitorSession.count({ where: { visitorId: session.visitorId } }),
      session.userId
        ? prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, email: true, name: true } })
        : null,
    ]);

    const timeline = [];
    pageViews.forEach((p) =>
      timeline.push({ type: 'page', at: p.createdAt, title: p.path, durationSec: p.durationSec || 0 })
    );
    events.forEach((e) =>
      timeline.push({
        type: e.type,
        at: e.createdAt,
        title: e.type === 'click' ? `Clicked "${e.label}"` : e.label,
        detail: e.path || null,
      })
    );

    // Server-side actions the logged-in user did during this visit.
    if (session.userId) {
      const from = new Date(new Date(session.startedAt).getTime() - 60 * 1000);
      const to = new Date(new Date(session.lastSeenAt).getTime() + 2 * 60 * 1000);
      const [jobs, exports] = await Promise.all([
        prisma.job.findMany({
          where: { userId: session.userId, createdAt: { gte: from, lte: to } },
          orderBy: { createdAt: 'asc' },
          select: { id: true, niche: true, countryName: true, zipCode: true, source: true, status: true, leadsFound: true, createdAt: true },
        }),
        prisma.exportHistory.findMany({
          where: { userId: session.userId, createdAt: { gte: from, lte: to } },
          orderBy: { createdAt: 'asc' },
          select: { id: true, destination: true, recordCount: true, status: true, createdAt: true },
        }),
      ]);
      jobs.forEach((j) =>
        timeline.push({
          type: 'search',
          at: j.createdAt,
          title: `Search: ${j.niche || 'custom query'}${j.countryName ? ' in ' + j.countryName : ''}${j.zipCode ? ' (' + j.zipCode + ')' : ''}`,
          detail: `${j.status} · ${j.leadsFound} leads · ${j.source || 'google'}`,
        })
      );
      exports.forEach((x) =>
        timeline.push({
          type: 'export',
          at: x.createdAt,
          title: `Exported ${x.recordCount} leads to ${x.destination}`,
          detail: x.status,
        })
      );
    }

    timeline.sort((a, b) => new Date(a.at) - new Date(b.at));

    return res.json({
      session: {
        id: session.id,
        visitorId: session.visitorId,
        user,
        source: session.source,
        medium: session.medium,
        campaign: session.campaign,
        referrer: session.referrer,
        landingPath: session.landingPath,
        countryName: session.countryName,
        device: session.device,
        browser: session.browser,
        os: session.os,
        startedAt: session.startedAt,
        lastSeenAt: session.lastSeenAt,
        durationSec: durationOf(session),
        pageCount: session.pageCount,
        eventCount: session.eventCount,
        visitorSessions,
      },
      timeline,
    });
  } catch (err) {
    logger.error('getTrafficSession error:', err);
    return res.status(500).json({ error: 'Failed to load session.' });
  }
}

export default { getTrafficOverview, listTrafficSessions, getTrafficSession };