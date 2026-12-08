import ExcelJS from 'exceljs';
import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';
import { getUsageSnapshot } from '../services/serperKeyManager.js';

// Same fix as backend/src/services/sheetsService.js#formatSheetTimestamp —
// any timestamp rendered into a saved report's label/filename must be
// pinned to Pakistan time with an explicit 12-hour clock, not the server's
// default (UTC) timezone, or the AM/PM ends up wrong for the person reading it.
const REPORT_TIMEZONE = 'Asia/Karachi';

function formatReportTimestamp(date = new Date()) {
  return date.toLocaleString('en-US', {
    timeZone: REPORT_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Admin dashboard analytics — SITE-WIDE (every user's data combined), unlike
 * controllers/analyticsController.js which is always scoped to req.user.id.
 * Every route here sits behind middleware/auth.js#requireAdmin (see
 * routes/admin.js) — req.user is guaranteed to be one of config.adminEmails,
 * but nothing below ever filters by userId (that's the whole point: an
 * admin sees everyone's activity).
 *
 * Same range/bucket conventions as analyticsController.js so the two stay
 * consistent for anyone reading both files.
 */

// Resolves a ?range=today|week|month (or ?start=&end=) query into a
// concrete UTC [start, end] window. Identical logic to
// analyticsController.js#resolveRange — kept as its own copy here so this
// file has no dependency on the per-user controller.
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

// Shared by GET /api/admin/overview and the "Save Report" snapshot below,
// so both always compute the exact same numbers the same way.
//
// Computed from the `jobs` table's own leadsFound/successfulCount/
// failedCount counters (set once, at the end of each job — see
// leadPersistenceService.js#finalizeJobResults) instead of grouping
// `leads` rows directly. Job rows are never touched by
// dbMonitorService's auto-clear (only `leads` rows are, once that table
// gets too big), so every number here stays accurate for ANY historical
// range forever — including after the leads table has been auto-cleared.
async function computeOverview(start, end) {
  const [jobGroups, totalJobs, activeUserRows] = await Promise.all([
    prisma.job.groupBy({
      by: ['source'],
      where: { createdAt: { gte: start, lte: end } },
      _sum: { leadsFound: true, successfulCount: true, failedCount: true },
    }),
    prisma.job.count({
      where: { createdAt: { gte: start, lte: end } },
    }),
    prisma.job.groupBy({
      by: ['userId'],
      where: { createdAt: { gte: start, lte: end } },
    }),
  ]);

  let totalLeads = 0;
  let successful = 0;
  let failed = 0;
  let google = 0;
  let catalogue = 0;

  for (const row of jobGroups) {
    const leads = row._sum.leadsFound || 0;
    totalLeads += leads;
    successful += row._sum.successfulCount || 0;
    failed += row._sum.failedCount || 0;
    if (row.source === 'google') google += leads;
    if (row.source === 'shopify_catalog') catalogue += leads;
  }

  return { totalLeads, successful, failed, totalJobs, activeUsers: activeUserRows.length, google, catalogue };
}

// GET /api/admin/overview?range=today|week|month
// Total leads, total jobs/searches, and how many distinct users were
// active — ALL users combined (no userId filter, unlike
// analyticsController.getOverview which this mirrors).
export async function getOverview(req, res) {
  try {
    const { start, end } = resolveRange(req.query);
    const overview = await computeOverview(start, end);
    return res.json({ range: req.query.range || 'today', ...overview });
  } catch (err) {
    logger.error('admin getOverview error:', err);
    return res.status(500).json({ error: 'Failed to load admin overview.' });
  }
}

// GET /api/admin/timeseries?range=day|week|month  OR  ?start=&end=
// Date-wise (or hour-wise for "day"/short custom ranges) leads count across
// ALL users. Bucketed by each JOB's createdAt and summed from the jobs
// table's own counters (see computeOverview's comment above) instead of
// grouping individual `leads` rows — a job's leads all land within its own
// short runtime, so this stays a close, and permanently
// leads-table-clear-proof, stand-in for per-lead bucketing.
//
// Custom-date support: when ?start=&end= are both given (e.g. from the
// admin dashboard's date-picker), resolveRange() already turns them into a
// concrete { start, end } window (range: 'custom') — same helper every
// other admin endpoint here uses. Granularity then follows the size of
// that window: hour-by-hour for anything <= 2 days (so a single custom day
// still reads like the existing "Today" tab), day-by-day otherwise.
export async function getTimeseries(req, res) {
  try {
    const hasCustomRange = Boolean(req.query.start && req.query.end);
    const requested = req.query.range;
    const range = hasCustomRange
      ? 'custom'
      : requested === 'week' || requested === 'month'
      ? requested
      : 'day';

    let start;
    let end;
    if (hasCustomRange) {
      ({ start, end } = resolveRange(req.query));
    } else if (range === 'day') {
      start = new Date(Date.now() - 24 * 60 * 60 * 1000);
      end = new Date();
    } else {
      ({ start, end } = resolveRange({ range }));
    }

    const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
    const granularity = range === 'day' || (range === 'custom' && end - start <= TWO_DAYS_MS) ? 'hour' : 'day';

    const rows = await prisma.$queryRaw`
      SELECT date_trunc(${granularity}, "createdAt") AS bucket,
        SUM(COALESCE("leadsFound", 0))::int AS total,
        SUM(COALESCE("successfulCount", 0))::int AS successful,
        SUM(COALESCE("failedCount", 0))::int AS failed
      FROM jobs
      WHERE "createdAt" >= ${start} AND "createdAt" <= ${end}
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
    logger.error('admin getTimeseries error:', err);
    return res.status(500).json({ error: 'Failed to load admin timeseries.' });
  }
}

// GET /api/admin/leads-by-user?range=today|week|month
// "Which user pulled how many leads" — groupBy userId and SUM each job's
// own leadsFound counter (see computeOverview's comment above), joined
// against the User table for a display name/email (Prisma's groupBy can't
// itself join, so we fetch the matching users separately and merge in
// memory).
async function computeLeadsByUser(start, end) {
  const grouped = await prisma.job.groupBy({
    by: ['userId'],
    where: { createdAt: { gte: start, lte: end } },
    _sum: { leadsFound: true },
    orderBy: { _sum: { leadsFound: 'desc' } },
  });

  const userIds = grouped.map((row) => row.userId);
  const users = userIds.length
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, email: true },
      })
    : [];
  const userById = new Map(users.map((u) => [u.id, u]));

  return grouped
    .map((row) => {
      const user = userById.get(row.userId);
      return {
        userId: row.userId,
        name: user?.name || null,
        email: user?.email || null,
        leadsCount: row._sum.leadsFound || 0,
      };
    })
    .sort((a, b) => b.leadsCount - a.leadsCount);
}

export async function getLeadsByUser(req, res) {
  try {
    const { start, end } = resolveRange(req.query);
    const rows = await computeLeadsByUser(start, end);
    return res.json({ range: req.query.range || 'today', rows });
  } catch (err) {
    logger.error('admin getLeadsByUser error:', err);
    return res.status(500).json({ error: 'Failed to load leads-by-user breakdown.' });
  }
}

// GET /api/admin/leads-by-country?range=today|week|month
// countryName lives on the Job (see prisma/schema.prisma), so this groups
// directly on the jobs table and SUMs each job's own leadsFound counter
// (see computeOverview's comment above) — no join against `leads` needed
// (or wanted: that table gets periodically cleared, this doesn't).
async function computeLeadsByCountry(start, end) {
  const rows = await prisma.$queryRaw`
    SELECT COALESCE("countryName", 'Unknown') AS country,
      SUM(COALESCE("leadsFound", 0))::int AS count
    FROM jobs
    WHERE "createdAt" >= ${start} AND "createdAt" <= ${end}
    GROUP BY country
    ORDER BY count DESC
  `;
  return rows.map((r) => ({ country: r.country, count: r.count }));
}

export async function getLeadsByCountry(req, res) {
  try {
    const { start, end } = resolveRange(req.query);
    const rows = await computeLeadsByCountry(start, end);
    return res.json({ range: req.query.range || 'today', rows });
  } catch (err) {
    logger.error('admin getLeadsByCountry error:', err);
    return res.status(500).json({ error: 'Failed to load leads-by-country breakdown.' });
  }
}

// GET /api/admin/queries?range=today|week|month&limit=100
// "Which user ran which search, and how many leads it found" — one row per
// Job, newest first. Joins User for a display name/email the same way
// getLeadsByUser does above (via Prisma's relation `include`, since this
// query isn't a groupBy).
async function computeQueries(start, end, limit) {
  const jobs = await prisma.job.findMany({
    where: { createdAt: { gte: start, lte: end } },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      userId: true,
      niche: true,
      productType: true,
      countryName: true,
      zipCode: true,
      source: true,
      status: true,
      leadsFound: true,
      successfulCount: true,
      failedCount: true,
      savedCount: true,
      createdAt: true,
      completedAt: true,
      user: { select: { name: true, email: true } },
    },
  });

  return jobs.map((job) => ({
    jobId: job.id,
    userId: job.userId,
    userName: job.user?.name || null,
    userEmail: job.user?.email || null,
    niche: job.niche,
    productType: job.productType,
    countryName: job.countryName,
    zipCode: job.zipCode,
    source: job.source,
    status: job.status,
    leadsFound: job.leadsFound,
    successfulCount: job.successfulCount,
    failedCount: job.failedCount,
    savedCount: job.savedCount,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
  }));
}

export async function getQueries(req, res) {
  try {
    const { start, end } = resolveRange(req.query);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500);
    const rows = await computeQueries(start, end, limit);
    return res.json({ range: req.query.range || 'today', rows });
  } catch (err) {
    logger.error('admin getQueries error:', err);
    return res.status(500).json({ error: 'Failed to load queries list.' });
  }
}

// GET /api/admin/serper-usage
// Per-key Serper.dev credit usage snapshot — see
// services/serperKeyManager.js#getUsageSnapshot for exactly what's tracked
// and why (locally-counted usage, no public "remaining credits" API).
export async function getSerperUsage(req, res) {
  try {
    const snapshot = await getUsageSnapshot();
    return res.json({ keys: snapshot });
  } catch (err) {
    logger.error('admin getSerperUsage error:', err);
    return res.status(500).json({ error: 'Failed to load Serper usage snapshot.' });
  }
}

// GET /api/admin/visits?range=day|week|month
// Date-wise (or hour-wise for "day") site-visit count, from the PageView
// table written by controllers/trackController.js (Phase 3 — see
// routes/track.js's POST /api/track/visit, fired by frontend/src/App.jsx
// on every page load / route change). Counts EVERY visit, guest or
// logged-in — userId on page_views is nullable and not filtered on here.
export async function getVisits(req, res) {
  try {
    const requested = req.query.range;
    const range = requested === 'week' || requested === 'month' ? requested : 'day';
    const { start, end } =
      range === 'day'
        ? { start: new Date(Date.now() - 24 * 60 * 60 * 1000), end: new Date() }
        : resolveRange({ range });
    const granularity = range === 'day' ? 'hour' : 'day';

    const rows = await prisma.$queryRaw`
      SELECT date_trunc(${granularity}, "createdAt") AS bucket,
        COUNT(*)::int AS total
      FROM page_views
      WHERE "createdAt" >= ${start} AND "createdAt" <= ${end}
      GROUP BY bucket
      ORDER BY bucket ASC
    `;

    return res.json({
      range,
      granularity,
      buckets: rows.map((r) => ({ bucket: r.bucket, total: r.total })),
    });
  } catch (err) {
    logger.error('admin getVisits error:', err);
    return res.status(500).json({ error: 'Failed to load visits.' });
  }
}

const PERIOD_RANGE = { day: 'today', week: 'week', month: 'month' };
const PERIOD_LABEL = { day: 'Daily', week: 'Weekly', month: 'Monthly' };

// POST /api/admin/reports  { period: 'day' | 'week' | 'month' }
// Freezes the same numbers the dashboard is showing (overview + leads by
// user + leads by country + the query list) into one JSON snapshot and
// stores it, so an admin can save today's/this week's/this month's report
// and come back to the exact same figures later, even after live numbers
// have moved on — see model SavedReport in prisma/schema.prisma.
export async function saveReport(req, res) {
  try {
    const period = ['day', 'week', 'month'].includes(req.body?.period) ? req.body.period : 'day';
    const range = PERIOD_RANGE[period];
    const { start, end } = resolveRange({ range });

    const [overview, leadsByUser, leadsByCountry, queries] = await Promise.all([
      computeOverview(start, end),
      computeLeadsByUser(start, end),
      computeLeadsByCountry(start, end),
      computeQueries(start, end, 500),
    ]);

    const label = `${PERIOD_LABEL[period]} report — ${formatReportTimestamp(end)}`;

    const report = await prisma.savedReport.create({
      data: {
        period,
        rangeStart: start,
        rangeEnd: end,
        label,
        summary: { overview, leadsByUser, leadsByCountry, queries },
        createdById: req.user.id,
      },
      select: { id: true, period: true, rangeStart: true, rangeEnd: true, label: true, createdAt: true },
    });

    return res.status(201).json({ report });
  } catch (err) {
    logger.error('admin saveReport error:', err);
    return res.status(500).json({ error: 'Failed to save report.' });
  }
}

// GET /api/admin/reports
// List of every saved report (newest first), light enough for a table —
// full summary JSON is only fetched at download time.
export async function listReports(req, res) {
  try {
    const reports = await prisma.savedReport.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: {
        id: true,
        period: true,
        rangeStart: true,
        rangeEnd: true,
        label: true,
        createdAt: true,
        createdBy: { select: { name: true, email: true } },
        summary: true,
      },
    });

    return res.json({
      reports: reports.map((r) => ({
        id: r.id,
        period: r.period,
        rangeStart: r.rangeStart,
        rangeEnd: r.rangeEnd,
        label: r.label,
        createdAt: r.createdAt,
        createdByName: r.createdBy?.name || null,
        createdByEmail: r.createdBy?.email || null,
        totalLeads: r.summary?.overview?.totalLeads ?? 0,
        totalJobs: r.summary?.overview?.totalJobs ?? 0,
      })),
    });
  } catch (err) {
    logger.error('admin listReports error:', err);
    return res.status(500).json({ error: 'Failed to load saved reports.' });
  }
}

// GET /api/admin/reports/:id
// Full detail for one saved report (whole summary JSON included) — used by
// the frontend's client-side PDF export, which needs the same
// leads-by-user/leads-by-country/queries numbers the .xlsx download uses,
// not just the lightweight totals listReports() returns for the table.
export async function getReportById(req, res) {
  try {
    const report = await prisma.savedReport.findUnique({
      where: { id: req.params.id },
      include: { createdBy: { select: { name: true, email: true } } },
    });
    if (!report) return res.status(404).json({ error: 'Report not found.' });

    return res.json({
      report: {
        id: report.id,
        period: report.period,
        rangeStart: report.rangeStart,
        rangeEnd: report.rangeEnd,
        label: report.label,
        createdAt: report.createdAt,
        createdByName: report.createdBy?.name || null,
        createdByEmail: report.createdBy?.email || null,
        summary: report.summary,
      },
    });
  } catch (err) {
    logger.error('admin getReportById error:', err);
    return res.status(500).json({ error: 'Failed to load report.' });
  }
}

// DELETE /api/admin/reports/:id
export async function deleteReport(req, res) {
  try {
    await prisma.savedReport.delete({ where: { id: req.params.id } });
    return res.json({ ok: true });
  } catch (err) {
    logger.error('admin deleteReport error:', err);
    return res.status(500).json({ error: 'Failed to delete report.' });
  }
}

// GET /api/admin/reports/:id/download
// Rebuilds a formatted .xlsx straight from the saved JSON snapshot (same
// ExcelJS library exportService.js already uses for leads exports) — no
// re-querying the database, so the download always matches exactly what
// was saved, not whatever the live numbers are now.
export async function downloadReport(req, res) {
  try {
    const report = await prisma.savedReport.findUnique({ where: { id: req.params.id } });
    if (!report) return res.status(404).json({ error: 'Report not found.' });

    const { overview = {}, leadsByUser = [], leadsByCountry = [], queries = [] } = report.summary || {};

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Shopify Leads Scraper';
    workbook.created = new Date();

    const overviewSheet = workbook.addWorksheet('Overview');
    overviewSheet.columns = [
      { header: 'Metric', key: 'metric', width: 28 },
      { header: 'Value', key: 'value', width: 18 },
    ];
    overviewSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    overviewSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } };
    overviewSheet.addRow({ metric: 'Report', value: report.label });
    overviewSheet.addRow({ metric: 'Period', value: report.period });
    overviewSheet.addRow({ metric: 'Range start', value: formatReportTimestamp(new Date(report.rangeStart)) });
    overviewSheet.addRow({ metric: 'Range end', value: formatReportTimestamp(new Date(report.rangeEnd)) });
    overviewSheet.addRow({ metric: 'Total leads', value: overview.totalLeads ?? 0 });
    overviewSheet.addRow({ metric: 'Successful', value: overview.successful ?? 0 });
    overviewSheet.addRow({ metric: 'Failed', value: overview.failed ?? 0 });
    overviewSheet.addRow({ metric: 'Total searches', value: overview.totalJobs ?? 0 });
    overviewSheet.addRow({ metric: 'Active users', value: overview.activeUsers ?? 0 });
    overviewSheet.addRow({ metric: 'Google leads', value: overview.google ?? 0 });
    overviewSheet.addRow({ metric: 'Catalogue leads', value: overview.catalogue ?? 0 });

    const userSheet = workbook.addWorksheet('Leads by User');
    userSheet.columns = [
      { header: 'Name', key: 'name', width: 24 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Leads', key: 'leadsCount', width: 12 },
    ];
    userSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    userSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } };
    leadsByUser.forEach((row) => userSheet.addRow({ name: row.name || '—', email: row.email || '—', leadsCount: row.leadsCount }));

    const countrySheet = workbook.addWorksheet('Leads by Country');
    countrySheet.columns = [
      { header: 'Country', key: 'country', width: 24 },
      { header: 'Leads', key: 'count', width: 12 },
    ];
    countrySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    countrySheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } };
    leadsByCountry.forEach((row) => countrySheet.addRow(row));

    const queriesSheet = workbook.addWorksheet('Searches');
    queriesSheet.columns = [
      { header: 'User', key: 'userName', width: 22 },
      { header: 'Email', key: 'userEmail', width: 28 },
      { header: 'Niche', key: 'niche', width: 20 },
      { header: 'Country', key: 'countryName', width: 18 },
      { header: 'Status', key: 'status', width: 14 },
      { header: 'Leads Found', key: 'leadsFound', width: 14 },
      { header: 'Started', key: 'createdAt', width: 24 },
    ];
    queriesSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    queriesSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } };
    queries.forEach((q) =>
      queriesSheet.addRow({
        userName: q.userName || '—',
        userEmail: q.userEmail || '—',
        niche: q.niche || '—',
        countryName: q.countryName || '—',
        status: q.status,
        leadsFound: q.leadsFound,
        createdAt: formatReportTimestamp(new Date(q.createdAt)),
      })
    );

    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `${report.label.replace(/[^a-z0-9 _-]/gi, '')}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(Buffer.from(buffer));
  } catch (err) {
    logger.error('admin downloadReport error:', err);
    return res.status(500).json({ error: 'Failed to download report.' });
  }
}

// GET /api/admin/users/:userId?range=day|week|month|year|all&page=1&limit=20
// Full per-user drill-down for the admin dashboard's "Leads by User" list —
// clicking a name there (see frontend UsersComparisonBarChart.jsx) routes to
// /admin/users/:userId and lands here: this ONE user's own search history —
// what they searched, when, from which source, status, how many leads —
// paginated and filterable by the same day/week/month/year/all buckets as
// the user-facing Search History page (see historyController.js
// #getSearchHistory, which this mirrors almost line for line). The only
// real difference: userId comes from the URL param here instead of
// req.user.id, since an admin is allowed to look at ANY user's activity —
// still safe because this whole router sits behind requireAdmin (see
// routes/admin.js), never trusting a userId a non-admin could tamper with.
function resolveUserDetailRange(range) {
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
  return { start: null, end: now }; // 'all' (or anything unrecognized) — no lower bound
}

export async function getUserDetail(req, res) {
  try {
    const userId = parseInt(req.params.userId, 10);
    if (!Number.isFinite(userId)) {
      return res.status(400).json({ error: 'Invalid user id.' });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, createdAt: true },
    });
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const range = ['day', 'week', 'month', 'year', 'all'].includes(req.query.range) ? req.query.range : 'all';
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const { start, end } = resolveUserDetailRange(range);

    const where = {
      userId,
      ...(start ? { createdAt: { gte: start, lte: end } } : {}),
    };

    const [total, jobs, agg] = await Promise.all([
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
      prisma.job.aggregate({
        where,
        _sum: { leadsFound: true, successfulCount: true, failedCount: true },
      }),
    ]);

    return res.json({
      user,
      range,
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
      summary: {
        totalJobs: total,
        totalLeads: agg._sum.leadsFound || 0,
        successful: agg._sum.successfulCount || 0,
        failed: agg._sum.failedCount || 0,
      },
      jobs,
    });
  } catch (err) {
    logger.error('admin getUserDetail error:', err);
    return res.status(500).json({ error: 'Failed to load user detail.' });
  }
}

export default {
  getOverview,
  getTimeseries,
  getLeadsByUser,
  getLeadsByCountry,
  getQueries,
  getSerperUsage,
  getVisits,
  saveReport,
  listReports,
  deleteReport,
  downloadReport,
  getReportById,
  getUserDetail,
};