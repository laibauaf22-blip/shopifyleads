import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';

/**
 * Progress Report analytics. Every function here reads req.user.id (set by
 * the requireAuth middleware — see routes/analytics.js) and every Prisma
 * query below is scoped to that userId. Nothing here ever accepts a userId
 * from the request body/query — that would let one user see another
 * user's data.
 *
 * All numbers come from database aggregation queries (COUNT/SUM/GROUP BY),
 * never by loading every lead row into memory.
 *
 * Definitions used consistently across every endpoint below:
 * - "successful" lead = a persisted Lead with BOTH a phone and an email
 *   (see classifyLead() in services/leadPersistenceService.js).
 * - "saved" = successful leads (i.e. leads worth keeping/exporting). If you
 *   want "saved" to instead mean "every persisted lead regardless of
 *   phone/email", swap `status: 'success'` for no status filter below.
 * - Non-Shopify / totally unreachable candidates are REJECTED before they
 *   ever become a Lead row (matches the scraper's existing behavior), so
 *   they never appear in any of these numbers.
 *
 * NOTE ON TIMEZONES: date buckets below use UTC (Postgres' default), since
 * there's currently no per-user timezone field on the User model. If you
 * want buckets in the user's local timezone, add a `timezone` column to
 * User and pass it into date_trunc(..., "createdAt", timezone) below.
 */

// Resolves a ?range=today|week|month (or ?start=&end=) query into a
// concrete UTC [start, end] window.
function resolveRange(query) {
  const now = new Date();
  const range = query.range || 'today';

  if (query.start && query.end) {
    const start = new Date(query.start);
    const end = new Date(query.end);
    if (!isNaN(start) && !isNaN(end)) return { range: 'custom', start, end };
  }

  if (range === 'week') {
    const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return { range, start, end: now };
  }
  if (range === 'month') {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    return { range, start, end: now };
  }
  if (range === '30d') {
    const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    return { range, start, end: now };
  }
  // default: "today"
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return { range: 'today', start, end: now };
}

// GET /api/analytics/overview?range=today|week|month
export async function getOverview(req, res) {
  try {
    const userId = req.user.id;
    const { start, end } = resolveRange(req.query);

    // Computed from the `jobs` table's own leadsFound/successfulCount/
    // failedCount counters (set once, at the end of each job — see
    // leadPersistenceService.js#finalizeJobResults) rather than by
    // counting/grouping `leads` rows directly. Job rows are never deleted
    // by dbMonitorService's auto-clear (only `leads` rows are, once the
    // table gets too big), so these numbers stay accurate for ANY
    // historical range forever, even after the leads table has been
    // cleared out from under it.
    const grouped = await prisma.job.groupBy({
      by: ['source'],
      where: { userId, createdAt: { gte: start, lte: end } },
      _sum: { leadsFound: true, successfulCount: true, failedCount: true },
    });

    let totalLeads = 0;
    let successful = 0;
    let failed = 0;
    let google = 0;
    let catalogue = 0;
    let customQuery = 0;

    for (const row of grouped) {
      const leads = row._sum.leadsFound || 0;
      totalLeads += leads;
      successful += row._sum.successfulCount || 0;
      failed += row._sum.failedCount || 0;
      if (row.source === 'google') google += leads;
      if (row.source === 'shopify_catalog') catalogue += leads;
      if (row.source === 'custom_query') customQuery += leads;
    }

    return res.json({
      range: req.query.range || 'today',
      totalLeads,
      successful,
      failed,
      saved: successful, // see "saved" definition in the file header comment
      google,
      catalogue,
      customQuery,
    });
  } catch (err) {
    logger.error('getOverview error:', err);
    return res.status(500).json({ error: 'Failed to load analytics overview.' });
  }
}

// GET /api/analytics/timeseries?range=day|week|month
export async function getTimeseries(req, res) {
  try {
    const userId = req.user.id;
    const requested = req.query.range;
    const range = requested === 'week' || requested === 'month' ? requested : 'day';
    const { start, end } =
      range === 'day'
        ? { start: new Date(Date.now() - 24 * 60 * 60 * 1000), end: new Date() }
        : resolveRange({ range });
    const granularity = range === 'day' ? 'hour' : 'day';

    // Bucketed by the JOB's createdAt and summed from the jobs table's own
    // counters (see getOverview's comment above for why) instead of
    // grouping individual `leads` rows — a job's leads all land within its
    // own short runtime, so this stays a close, and permanently
    // leads-table-clear-proof, stand-in for per-lead bucketing.
    const rows = await prisma.$queryRaw`
      SELECT date_trunc(${granularity}, "createdAt") AS bucket,
        SUM(COALESCE("leadsFound", 0))::int AS total,
        SUM(COALESCE("successfulCount", 0))::int AS successful,
        SUM(COALESCE("failedCount", 0))::int AS failed
      FROM jobs
      WHERE "userId" = ${userId} AND "createdAt" >= ${start} AND "createdAt" <= ${end}
      GROUP BY bucket
      ORDER BY bucket ASC
    `;

    return res.json({
      range,
      granularity,
      buckets: rows.map((r) => ({
        bucket: r.bucket,
        total: r.total,
        successful: r.successful,
        failed: r.failed,
      })),
    });
  } catch (err) {
    logger.error('getTimeseries error:', err);
    return res.status(500).json({ error: 'Failed to load analytics timeseries.' });
  }
}

// GET /api/analytics/sources?range=today|week|month
export async function getSources(req, res) {
  try {
    const userId = req.user.id;
    const { start, end } = resolveRange(req.query);

    // Same job-table-based approach as getOverview above.
    const grouped = await prisma.job.groupBy({
      by: ['source'],
      where: { userId, createdAt: { gte: start, lte: end } },
      _sum: { leadsFound: true },
    });

    let google = 0;
    let catalogue = 0;
    let customQuery = 0;
    for (const row of grouped) {
      if (row.source === 'google') google = row._sum.leadsFound || 0;
      if (row.source === 'shopify_catalog') catalogue = row._sum.leadsFound || 0;
      if (row.source === 'custom_query') customQuery = row._sum.leadsFound || 0;
    }

    return res.json({ google, catalogue, customQuery });
  } catch (err) {
    logger.error('getSources error:', err);
    return res.status(500).json({ error: 'Failed to load source breakdown.' });
  }
}

// GET /api/analytics/saved?range=today|week|month
// Reads from export_history (Excel/Google Sheets exports), NOT from leads —
// this answers "where did the user's leads actually end up", separate from
// the overview's "saved" (successful-lead) count above.
export async function getSavedBreakdown(req, res) {
  try {
    const userId = req.user.id;
    const { start, end } = resolveRange(req.query);

    const grouped = await prisma.exportHistory.groupBy({
      by: ['destination'],
      where: { userId, status: 'success', createdAt: { gte: start, lte: end } },
      _sum: { recordCount: true },
    });

    const breakdown = {};
    for (const row of grouped) {
      breakdown[row.destination] = row._sum.recordCount || 0;
    }

    return res.json(breakdown);
  } catch (err) {
    logger.error('getSavedBreakdown error:', err);
    return res.status(500).json({ error: 'Failed to load saved/export breakdown.' });
  }
}

// GET /api/analytics/recent?limit=20
export async function getRecentActivity(req, res) {
  try {
    const userId = req.user.id;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const jobs = await prisma.job.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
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
        successfulCount: true,
        failedCount: true,
        savedCount: true,
        createdAt: true,
        completedAt: true,
      },
    });

    return res.json({ jobs });
  } catch (err) {
    logger.error('getRecentActivity error:', err);
    return res.status(500).json({ error: 'Failed to load recent activity.' });
  }
}

const ACTIVE_STATUSES = ['running', 'pending', 'searching', 'scraping'];

// Decides what colour a single ZIP gets in the job detail view:
//   success -> green  (its search worked AND all the stores it found were scraped)
//   failed  -> red    (search failed, was never reached/skipped because the job was
//                      cancelled/failed, or was only partly scraped) — re-run these
//   pending -> grey   (job is still running and this ZIP hasn't finished yet)
function classifyZip(entry, jobStatus) {
  const jobActive = ACTIVE_STATUSES.includes(jobStatus);
  const jobCompleted = jobStatus === 'completed';
  const e = entry || {};
  const leads = e.leads || 0;

  if (e.status === 'failed') {
    return { state: 'failed', reason: e.error ? `Search failed: ${e.error}` : 'Search failed', leads };
  }

  if (e.status === 'completed') {
    const found = typeof e.found === 'number' ? e.found : null;
    const processed = e.processed || 0;
    if (jobCompleted) return { state: 'success', reason: found === 0 ? 'No stores found' : null, leads };
    if (found === 0) return { state: 'success', reason: 'No stores found', leads };
    if (found !== null && processed >= found) return { state: 'success', reason: null, leads };
    if (jobActive) {
      return { state: 'pending', reason: found !== null ? `Scraping ${processed}/${found}` : 'Searching done, scraping…', leads };
    }
    // cancelled / failed before every store from this ZIP was scraped
    return {
      state: 'failed',
      reason: found !== null ? `Stopped early — only ${processed} of ${found} stores scraped` : 'Stopped before scraping',
      leads,
    };
  }

  // waiting / running / skipped / never recorded
  if (jobActive) return { state: 'pending', reason: e.status === 'running' ? 'Searching…' : 'Waiting', leads };
  if (jobCompleted) return { state: 'failed', reason: 'Not processed', leads };
  return { state: 'failed', reason: jobStatus === 'cancelled' ? 'Not reached (cancelled)' : 'Not reached (search failed)', leads };
}

// GET /api/analytics/jobs/:id
// Everything the Progress Report's "click a row" detail view needs: the query
// the user entered, and a green/red result for every ZIP of the search.
export async function getJobDetails(req, res) {
  try {
    const userId = req.user.id;
    const job = await prisma.job.findFirst({
      where: { id: String(req.params.id), userId }, // scoped to the logged-in user
      select: {
        id: true,
        niche: true,
        productType: true,
        countryCode: true,
        countryName: true,
        zipCode: true,
        zipCodes: true,
        zipResults: true,
        customQuery: true,
        rawQuery: true,
        source: true,
        status: true,
        error: true,
        leadsFound: true,
        successfulCount: true,
        failedCount: true,
        createdAt: true,
        completedAt: true,
      },
    });
    if (!job) return res.status(404).json({ error: 'Search not found.' });

    const zipCodes = Array.isArray(job.zipCodes) ? job.zipCodes : [];
    const zipResults = job.zipResults && typeof job.zipResults === 'object' ? job.zipResults : {};
    const isBatch = zipCodes.length > 0;

    let zips = [];
    if (isBatch) {
      zips = zipCodes.map((zip) => ({ zip, ...classifyZip(zipResults[zip], job.status) }));
    } else if (job.zipCode) {
      // Normal single Town/ZIP search — one entry, judged by the job's own outcome.
      const active = ACTIVE_STATUSES.includes(job.status);
      const state = active ? 'pending' : job.status === 'completed' ? 'success' : 'failed';
      const reason = job.status === 'cancelled' ? 'Cancelled' : job.status === 'failed' ? job.error || 'Search failed' : null;
      zips = [{ zip: job.zipCode, state, reason, leads: job.leadsFound || 0 }];
    }

    const summary = {
      total: zips.length,
      success: zips.filter((z) => z.state === 'success').length,
      failed: zips.filter((z) => z.state === 'failed').length,
      pending: zips.filter((z) => z.state === 'pending').length,
    };

    return res.json({
      job: {
        id: job.id,
        source: job.source,
        status: job.status,
        error: job.error,
        niche: job.productType || job.niche || null,
        customQuery: job.customQuery,
        searchQuery: job.rawQuery,
        countryCode: job.countryCode,
        countryName: job.countryName,
        town: isBatch ? null : job.zipCode,
        leadsFound: job.leadsFound || 0,
        successfulCount: job.successfulCount || 0,
        failedCount: job.failedCount || 0,
        createdAt: job.createdAt,
        completedAt: job.completedAt,
      },
      isBatch,
      zips,
      summary,
    });
  } catch (err) {
    logger.error('getJobDetails error:', err);
    return res.status(500).json({ error: 'Failed to load search details.' });
  }
}

export default { getOverview, getTimeseries, getSources, getSavedBreakdown, getRecentActivity, getJobDetails };