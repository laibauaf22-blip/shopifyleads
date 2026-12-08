import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';

/**
 * Search History. Every search the user has ever run is already stored as
 * a row in the `jobs` table (see prisma/schema.prisma — Job model), so this
 * file does NOT need a new table: it just reads/paginates/filters that same
 * data that the scraper already writes on every run (see jobManager.js).
 *
 * Just like analyticsController.js, everything here is scoped to
 * req.user.id (set by requireAuth — see routes/history.js) and never trusts
 * a userId coming from the request itself.
 */

// Turns ?range=day|week|month|year|all into a UTC [start, end] window.
// Mirrors resolveRange() in analyticsController.js so "Today"/"This Month"
// mean the same thing across both pages.
function resolveHistoryRange(range) {
  const now = new Date();
  if (range === 'day') {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    return { start, end: now };
  }
  if (range === 'week') {
    return { start: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), end: now };
  }
  if (range === 'month') {
    return { start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), end: now };
  }
  if (range === 'year') {
    return { start: new Date(Date.UTC(now.getUTCFullYear(), 0, 1)), end: now };
  }
  // 'all' (or anything unrecognized) — no lower bound.
  return { start: null, end: now };
}

// GET /api/history?range=day|week|month|year|all&page=1&limit=20
// Returns a paginated list of every search (Job) the logged-in user has
// run, newest first, optionally restricted to a day/week/month/year window.
export async function getSearchHistory(req, res) {
  try {
    const userId = req.user.id;
    const range = ['day', 'week', 'month', 'year', 'all'].includes(req.query.range)
      ? req.query.range
      : 'all';
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const { start, end } = resolveHistoryRange(range);

    const where = {
      userId,
      ...(start ? { createdAt: { gte: start, lte: end } } : {}),
    };

    const [total, jobs] = await Promise.all([
      prisma.job.count({ where }),
      prisma.job.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          niche: true,
          productType: true,
          countryName: true,
          countryCode: true,
          zipCode: true,
          source: true,
          status: true,
          leadsFound: true,
          successfulCount: true,
          failedCount: true,
          savedCount: true,
          createdAt: true,
          completedAt: true,
        },
      }),
    ]);

    return res.json({
      range,
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
      jobs,
    });
  } catch (err) {
    logger.error('getSearchHistory error:', err);
    return res.status(500).json({ error: 'Failed to load search history.' });
  }
}

// GET /api/history/grouped?groupBy=day|month|year
// Optional: counts of searches bucketed by day/month/year, newest first —
// handy if you later want a "N searches this {bucket}" summary strip or a
// small history chart above the table. Not required by the table itself.
export async function getSearchHistoryGrouped(req, res) {
  try {
    const userId = req.user.id;
    const groupBy = ['day', 'month', 'year'].includes(req.query.groupBy) ? req.query.groupBy : 'day';

    const rows = await prisma.$queryRaw`
      SELECT date_trunc(${groupBy}, "createdAt") AS bucket,
        COUNT(*)::int AS total,
        SUM(COALESCE("successfulCount", 0))::int AS successful,
        SUM(COALESCE("leadsFound", 0))::int AS "leadsFound"
      FROM jobs
      WHERE "userId" = ${userId}
      GROUP BY bucket
      ORDER BY bucket DESC
      LIMIT 60
    `;

    return res.json({
      groupBy,
      buckets: rows.map((r) => ({
        bucket: r.bucket,
        total: r.total,
        successful: r.successful,
        leadsFound: r.leadsFound,
      })),
    });
  } catch (err) {
    logger.error('getSearchHistoryGrouped error:', err);
    return res.status(500).json({ error: 'Failed to load grouped search history.' });
  }
}

export default { getSearchHistory, getSearchHistoryGrouped };