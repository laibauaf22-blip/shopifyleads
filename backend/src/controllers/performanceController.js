import ExcelJS from 'exceljs';
import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';

/**
 * Team Performance (admin only — mounted in routes/admin.js behind
 * requireAdmin).
 *
 * What the SYSTEM knows : how many leads each user pulled (jobs.leadsFound).
 * What the TEAM LEAD adds: how many of those leads were USEFUL and how many
 *                          turned into a MEETING (typed in by hand, stored per
 *                          user per day in team_performance_entries).
 *
 * Percentages (all computed here, one place, so the page / Excel / charts can
 * never disagree):
 *   usefulRate  = usefulLeads / systemLeads   (how good were the leads?)
 *   meetingRate = meetings    / usefulLeads   (how many useful leads closed to a meeting?)
 *   successRate = meetings    / systemLeads   (overall: how much of the work paid off?)
 *
 * All calendar days are Pakistan days (UTC+5, Pakistan has no DST), the same
 * timezone the rest of the app already uses for reports.
 */

const PKT_OFFSET = '+05:00';
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 366;
const MAX_COUNT = 1_000_000;

// ---------------------------------------------------------------------------
// Table bootstrap — same idea as services/allowedEmailService.js: if the
// Prisma migration hasn't been run yet, create the table on first use so the
// page works straight away. Idempotent and identical to the migration SQL.
// ---------------------------------------------------------------------------
let readyPromise = null;
function ensureTable() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "team_performance_entries" (
          "id" TEXT NOT NULL,
          "userId" INTEGER NOT NULL,
          "entryDate" DATE NOT NULL,
          "usefulLeads" INTEGER NOT NULL DEFAULT 0,
          "meetings" INTEGER NOT NULL DEFAULT 0,
          "note" TEXT,
          "updatedById" INTEGER,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL,
          CONSTRAINT "team_performance_entries_pkey" PRIMARY KEY ("id")
        )`);
      await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS "team_performance_entries_entryDate_idx" ON "team_performance_entries"("entryDate")`
      );
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "team_performance_entries_userId_entryDate_key" ON "team_performance_entries"("userId", "entryDate")`
      );
    })().catch((err) => {
      readyPromise = null; // retry next request
      throw err;
    });
  }
  return readyPromise;
}

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------
function isValidDay(str) {
  if (typeof str !== 'string' || !DAY_RE.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

const pktStart = (day) => new Date(`${day}T00:00:00.000${PKT_OFFSET}`);
const pktEnd = (day) => new Date(`${day}T23:59:59.999${PKT_OFFSET}`);
const dbDate = (day) => new Date(`${day}T00:00:00.000Z`); // for @db.Date columns

function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function listDays(from, to) {
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
}

function parseRange(query) {
  const { from, to } = query;
  if (!isValidDay(from) || !isValidDay(to)) {
    return { error: 'Please provide valid "from" and "to" dates (YYYY-MM-DD).' };
  }
  if (from > to) return { error: '"from" date must be on or before the "to" date.' };
  if (listDays(from, to).length > MAX_RANGE_DAYS) {
    return { error: `Date range cannot be longer than ${MAX_RANGE_DAYS} days.` };
  }
  return { from, to, start: pktStart(from), end: pktEnd(to) };
}

const pct = (num, den) => (den > 0 ? Math.round((num / den) * 1000) / 10 : null);

function withRates(row) {
  return {
    ...row,
    usefulRate: pct(row.usefulLeads, row.systemLeads),
    meetingRate: pct(row.meetings, row.usefulLeads),
    successRate: pct(row.meetings, row.systemLeads),
  };
}

const STATUS_TEXT = { above: 'Above average', on_par: 'On par', below: 'Below average', no_data: 'No data entered' };
const hasEntries = (r) => r.usefulLeads > 0 || r.meetings > 0;

// How is this member doing compared to the TEAM's overall success rate?
//   above   = at least 15% better than the team average
//   below   = at least 15% worse than the team average
//   on_par  = in between
//   no_data = nothing entered yet (or nothing to compare against)
function statusFor(row, teamRate) {
  if (!hasEntries(row) || row.successRate === null || teamRate === null) return 'no_data';
  if (teamRate === 0) return row.successRate > 0 ? 'above' : 'on_par';
  const ratio = row.successRate / teamRate;
  if (ratio >= 1.15) return 'above';
  if (ratio <= 0.85) return 'below';
  return 'on_par';
}

// ---------------------------------------------------------------------------
// Shared data loader — used by the JSON endpoint AND the Excel export so both
// are guaranteed to show identical numbers.
// ---------------------------------------------------------------------------
async function buildPerformance({ from, to, start, end }) {
  const [users, jobsByUser, jobsByDay, entries] = await Promise.all([
    prisma.user.findMany({ select: { id: true, name: true, email: true }, orderBy: { id: 'asc' } }),
    prisma.job.groupBy({
      by: ['userId'],
      where: { createdAt: { gte: start, lte: end } },
      _sum: { leadsFound: true },
    }),
    prisma.$queryRaw`
      SELECT to_char((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Karachi'), 'YYYY-MM-DD') AS day,
        SUM(COALESCE("leadsFound", 0))::int AS total
      FROM jobs
      WHERE "createdAt" >= ${start} AND "createdAt" <= ${end}
      GROUP BY day
    `,
    prisma.teamPerformanceEntry.findMany({
      where: { entryDate: { gte: dbDate(from), lte: dbDate(to) } },
      select: { userId: true, entryDate: true, usefulLeads: true, meetings: true },
    }),
  ]);

  const systemByUser = new Map(jobsByUser.map((r) => [r.userId, r._sum.leadsFound || 0]));
  const systemByDay = new Map(jobsByDay.map((r) => [r.day, r.total]));

  const entryByUser = new Map();
  const entryByDay = new Map();
  for (const e of entries) {
    const day = e.entryDate.toISOString().slice(0, 10);
    const u = entryByUser.get(e.userId) || { usefulLeads: 0, meetings: 0 };
    u.usefulLeads += e.usefulLeads;
    u.meetings += e.meetings;
    entryByUser.set(e.userId, u);
    const d = entryByDay.get(day) || { usefulLeads: 0, meetings: 0 };
    d.usefulLeads += e.usefulLeads;
    d.meetings += e.meetings;
    entryByDay.set(day, d);
  }

  const rows = users
    .map((u) =>
      withRates({
        userId: u.id,
        name: u.name || null,
        email: u.email,
        systemLeads: systemByUser.get(u.id) || 0,
        usefulLeads: entryByUser.get(u.id)?.usefulLeads || 0,
        meetings: entryByUser.get(u.id)?.meetings || 0,
      })
    )
    // Hide users who have nothing at all in this range (e.g. an old account
    // that never searched) — everyone with leads OR a manual entry stays.
    .filter((r) => r.systemLeads > 0 || r.usefulLeads > 0 || r.meetings > 0)
    .sort((a, b) => b.systemLeads - a.systemLeads || (a.name || a.email).localeCompare(b.name || b.email));

  const totals = withRates(
    rows.reduce(
      (t, r) => ({
        systemLeads: t.systemLeads + r.systemLeads,
        usefulLeads: t.usefulLeads + r.usefulLeads,
        meetings: t.meetings + r.meetings,
      }),
      { systemLeads: 0, usefulLeads: 0, meetings: 0 }
    )
  );

  // Rank members by overall success % (only people who actually have
  // useful-lead / meeting numbers entered take part in the ranking).
  const rankable = rows
    .filter(hasEntries)
    .filter((r) => r.successRate !== null)
    .sort((a, b) => b.successRate - a.successRate || b.meetings - a.meetings);
  rows.forEach((r) => {
    r.status = statusFor(r, totals.successRate);
    const idx = rankable.indexOf(r);
    r.rank = idx >= 0 ? idx + 1 : null;
  });

  const daily = listDays(from, to).map((date) =>
    withRates({
      date,
      systemLeads: systemByDay.get(date) || 0,
      usefulLeads: entryByDay.get(date)?.usefulLeads || 0,
      meetings: entryByDay.get(date)?.meetings || 0,
    })
  );

  return { from, to, rows, totals, daily, rankedCount: rankable.length };
}

// GET /api/admin/performance?from=YYYY-MM-DD&to=YYYY-MM-DD
export async function getPerformance(req, res) {
  try {
    const range = parseRange(req.query);
    if (range.error) return res.status(400).json({ error: range.error });
    await ensureTable();
    return res.json(await buildPerformance(range));
  } catch (err) {
    logger.error('admin getPerformance error:', err);
    return res.status(500).json({ error: 'Failed to load team performance.' });
  }
}

// GET /api/admin/performance/entries?date=YYYY-MM-DD
// Data for the "enter useful leads / meetings" form: every user, what the
// system counted for that day, and whatever the admin already typed in.
export async function getPerformanceEntries(req, res) {
  try {
    const { date } = req.query;
    if (!isValidDay(date)) return res.status(400).json({ error: 'Please provide a valid "date" (YYYY-MM-DD).' });
    await ensureTable();

    const [users, jobsByUser, entries] = await Promise.all([
      prisma.user.findMany({ select: { id: true, name: true, email: true }, orderBy: { id: 'asc' } }),
      prisma.job.groupBy({
        by: ['userId'],
        where: { createdAt: { gte: pktStart(date), lte: pktEnd(date) } },
        _sum: { leadsFound: true },
      }),
      prisma.teamPerformanceEntry.findMany({ where: { entryDate: dbDate(date) } }),
    ]);

    const systemByUser = new Map(jobsByUser.map((r) => [r.userId, r._sum.leadsFound || 0]));
    const entryByUser = new Map(entries.map((e) => [e.userId, e]));

    const rows = users
      .map((u) => ({
        userId: u.id,
        name: u.name || null,
        email: u.email,
        systemLeads: systemByUser.get(u.id) || 0,
        usefulLeads: entryByUser.get(u.id)?.usefulLeads ?? 0,
        meetings: entryByUser.get(u.id)?.meetings ?? 0,
        note: entryByUser.get(u.id)?.note || '',
        hasEntry: entryByUser.has(u.id),
      }))
      .filter((r) => r.systemLeads > 0 || r.hasEntry)
      .sort((a, b) => b.systemLeads - a.systemLeads || (a.name || a.email).localeCompare(b.name || b.email));

    // Everyone else (no leads that day, no entry yet) — still selectable so
    // the admin can log numbers for someone who worked outside the tool.
    const others = users
      .filter((u) => !rows.some((r) => r.userId === u.id))
      .map((u) => ({ userId: u.id, name: u.name || null, email: u.email }));

    return res.json({ date, rows, others });
  } catch (err) {
    logger.error('admin getPerformanceEntries error:', err);
    return res.status(500).json({ error: 'Failed to load entries for that date.' });
  }
}

// GET /api/admin/performance/entries/range?from=YYYY-MM-DD&to=YYYY-MM-DD
// Everything the Analytics page's "View data" tab needs for a week / month /
// custom range: one row per member per day (what the system counted + what
// the admin typed in), plus per-member and overall totals.
export async function getPerformanceEntriesRange(req, res) {
  try {
    const range = parseRange(req.query);
    if (range.error) return res.status(400).json({ error: range.error });
    const { from, to, start, end } = range;
    await ensureTable();

    const [users, jobsByUserDay, entries] = await Promise.all([
      prisma.user.findMany({ select: { id: true, name: true, email: true }, orderBy: { id: 'asc' } }),
      prisma.$queryRaw`
        SELECT "userId", to_char((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Karachi'), 'YYYY-MM-DD') AS day,
          SUM(COALESCE("leadsFound", 0))::int AS total
        FROM jobs
        WHERE "createdAt" >= ${start} AND "createdAt" <= ${end}
        GROUP BY "userId", day
      `,
      prisma.teamPerformanceEntry.findMany({
        where: { entryDate: { gte: dbDate(from), lte: dbDate(to) } },
        select: { userId: true, entryDate: true, usefulLeads: true, meetings: true, note: true },
      }),
    ]);

    const userById = new Map(users.map((u) => [u.id, u]));
    const cells = new Map(); // "userId|day" -> row
    const cell = (userId, day) => {
      const key = `${userId}|${day}`;
      if (!cells.has(key)) cells.set(key, { userId, date: day, systemLeads: 0, usefulLeads: 0, meetings: 0, note: '', hasEntry: false });
      return cells.get(key);
    };
    for (const j of jobsByUserDay) cell(j.userId, j.day).systemLeads = j.total || 0;
    for (const e of entries) {
      const c = cell(e.userId, e.entryDate.toISOString().slice(0, 10));
      c.usefulLeads = e.usefulLeads;
      c.meetings = e.meetings;
      c.note = e.note || '';
      c.hasEntry = true;
    }

    const rows = Array.from(cells.values())
      .filter((r) => userById.has(r.userId) && (r.systemLeads > 0 || r.hasEntry))
      .map((r) => {
        const u = userById.get(r.userId);
        return withRates({ ...r, name: u.name || null, email: u.email });
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.systemLeads - a.systemLeads));

    const memberMap = new Map();
    for (const r of rows) {
      const m = memberMap.get(r.userId) || {
        userId: r.userId,
        name: r.name,
        email: r.email,
        systemLeads: 0,
        usefulLeads: 0,
        meetings: 0,
        daysWithEntry: 0,
      };
      m.systemLeads += r.systemLeads;
      m.usefulLeads += r.usefulLeads;
      m.meetings += r.meetings;
      if (r.hasEntry) m.daysWithEntry += 1;
      memberMap.set(r.userId, m);
    }
    const members = Array.from(memberMap.values())
      .map(withRates)
      .sort((a, b) => b.systemLeads - a.systemLeads || (a.name || a.email).localeCompare(b.name || b.email));

    const totals = withRates(
      members.reduce(
        (t, m) => ({
          systemLeads: t.systemLeads + m.systemLeads,
          usefulLeads: t.usefulLeads + m.usefulLeads,
          meetings: t.meetings + m.meetings,
        }),
        { systemLeads: 0, usefulLeads: 0, meetings: 0 }
      )
    );

    return res.json({ from, to, rows, members, totals });
  } catch (err) {
    logger.error('admin getPerformanceEntriesRange error:', err);
    return res.status(500).json({ error: 'Failed to load entries for that range.' });
  }
}

function toCount(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > MAX_COUNT) return null;
  return n;
}

// PUT /api/admin/performance/entries
// body: { date: 'YYYY-MM-DD', entries: [{ userId, usefulLeads, meetings, note }] }
// Saves the whole day in one transaction. A row with 0 / 0 / no note is
// treated as "nothing entered" and removes any earlier entry for that user.
export async function savePerformanceEntries(req, res) {
  try {
    const { date, entries } = req.body || {};
    if (!isValidDay(date)) return res.status(400).json({ error: 'Please provide a valid "date" (YYYY-MM-DD).' });
    if (date > addDays(new Date().toISOString().slice(0, 10), 1)) {
      return res.status(400).json({ error: 'Date cannot be in the future.' });
    }
    if (!Array.isArray(entries) || entries.length === 0 || entries.length > 500) {
      return res.status(400).json({ error: 'No entries to save.' });
    }

    const cleaned = [];
    for (const raw of entries) {
      const userId = Number.parseInt(raw?.userId, 10);
      const usefulLeads = toCount(raw?.usefulLeads ?? 0);
      const meetings = toCount(raw?.meetings ?? 0);
      if (!Number.isInteger(userId) || usefulLeads === null || meetings === null) {
        return res.status(400).json({ error: 'Useful leads and meetings must be whole numbers (0 or more).' });
      }
      const note = String(raw?.note || '').trim().slice(0, 500) || null;
      cleaned.push({ userId, usefulLeads, meetings, note });
    }

    await ensureTable();

    const existingUsers = await prisma.user.findMany({
      where: { id: { in: cleaned.map((c) => c.userId) } },
      select: { id: true },
    });
    const validIds = new Set(existingUsers.map((u) => u.id));
    const entryDate = dbDate(date);

    const ops = [];
    for (const c of cleaned) {
      if (!validIds.has(c.userId)) continue;
      const isEmpty = c.usefulLeads === 0 && c.meetings === 0 && !c.note;
      if (isEmpty) {
        ops.push(prisma.teamPerformanceEntry.deleteMany({ where: { userId: c.userId, entryDate } }));
      } else {
        ops.push(
          prisma.teamPerformanceEntry.upsert({
            where: { userId_entryDate: { userId: c.userId, entryDate } },
            create: { ...c, entryDate, updatedById: req.user.id },
            update: { usefulLeads: c.usefulLeads, meetings: c.meetings, note: c.note, updatedById: req.user.id },
          })
        );
      }
    }
    await prisma.$transaction(ops);

    return res.json({ ok: true, saved: ops.length });
  } catch (err) {
    logger.error('admin savePerformanceEntries error:', err);
    return res.status(500).json({ error: 'Failed to save entries.' });
  }
}

// GET /api/admin/performance/members/:userId?from=&to=
// One member's own performance: their numbers, how they compare with the team
// average and with the previous period of the same length, plus a day-by-day
// breakdown, activity stats and any notes the admin typed.
export async function getMemberPerformance(req, res) {
  try {
    const userId = Number.parseInt(req.params.userId, 10);
    if (!Number.isInteger(userId)) return res.status(400).json({ error: 'Invalid user id.' });
    const range = parseRange(req.query);
    if (range.error) return res.status(400).json({ error: range.error });
    await ensureTable();

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } });
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const { from, to, start, end } = range;
    const dayCount = listDays(from, to).length;
    const prevTo = addDays(from, -1);
    const prevFrom = addDays(from, -dayCount);
    const prevRange = { from: prevFrom, to: prevTo, start: pktStart(prevFrom), end: pktEnd(prevTo) };

    const [cur, prev, jobsByDay, entries] = await Promise.all([
      buildPerformance(range),
      buildPerformance(prevRange),
      prisma.$queryRaw`
        SELECT to_char((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Karachi'), 'YYYY-MM-DD') AS day,
          SUM(COALESCE("leadsFound", 0))::int AS total,
          COUNT(*)::int AS searches
        FROM jobs
        WHERE "userId" = ${userId} AND "createdAt" >= ${start} AND "createdAt" <= ${end}
        GROUP BY day
      `,
      prisma.teamPerformanceEntry.findMany({
        where: { userId, entryDate: { gte: dbDate(from), lte: dbDate(to) } },
        select: { entryDate: true, usefulLeads: true, meetings: true, note: true },
        orderBy: { entryDate: 'desc' },
      }),
    ]);

    const empty = withRates({ userId, name: user.name, email: user.email, systemLeads: 0, usefulLeads: 0, meetings: 0 });
    const member = cur.rows.find((r) => r.userId === userId) || { ...empty, status: 'no_data', rank: null };
    const previous = prev.rows.find((r) => r.userId === userId) || empty;

    const jobDay = new Map(jobsByDay.map((r) => [r.day, r]));
    const entryDay = new Map(entries.map((e) => [e.entryDate.toISOString().slice(0, 10), e]));
    const daily = listDays(from, to).map((date) =>
      withRates({
        date,
        systemLeads: jobDay.get(date)?.total || 0,
        searches: jobDay.get(date)?.searches || 0,
        usefulLeads: entryDay.get(date)?.usefulLeads || 0,
        meetings: entryDay.get(date)?.meetings || 0,
      })
    );

    const activeDays = daily.filter((d) => d.systemLeads > 0).length;
    const best = daily.reduce((b, d) => (d.systemLeads > (b?.systemLeads || 0) ? d : b), null);
    const stats = {
      totalDays: dayCount,
      activeDays,
      searches: daily.reduce((t, d) => t + d.searches, 0),
      avgLeadsPerActiveDay: activeDays > 0 ? Math.round(member.systemLeads / activeDays) : 0,
      bestDay: best ? { date: best.date, systemLeads: best.systemLeads } : null,
    };

    return res.json({
      user,
      from,
      to,
      prevFrom,
      prevTo,
      member,
      previous,
      team: {
        members: cur.rows.length,
        rankedCount: cur.rankedCount,
        systemLeads: cur.totals.systemLeads,
        usefulRate: cur.totals.usefulRate,
        meetingRate: cur.totals.meetingRate,
        successRate: cur.totals.successRate,
        avgLeadsPerMember: cur.rows.length ? Math.round(cur.totals.systemLeads / cur.rows.length) : 0,
      },
      daily,
      stats,
      notes: entries
        .filter((e) => e.note)
        .map((e) => ({ date: e.entryDate.toISOString().slice(0, 10), note: e.note, usefulLeads: e.usefulLeads, meetings: e.meetings })),
    });
  } catch (err) {
    logger.error('admin getMemberPerformance error:', err);
    return res.status(500).json({ error: 'Failed to load member performance.' });
  }
}

// GET /api/admin/performance/export?from=&to=  ->  .xlsx
export async function exportPerformance(req, res) {
  try {
    const range = parseRange(req.query);
    if (range.error) return res.status(400).json({ error: range.error });
    await ensureTable();
    const { from, to, rows, totals, daily } = await buildPerformance(range);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Shopify Leads Scraper';
    workbook.created = new Date();

    const styleHeader = (sheet) => {
      sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } };
    };
    // Rates are stored as real fractions with a % number format so they stay
    // numeric (sortable / chartable) in Excel; null -> "—".
    const rate = (v) => (v === null || v === undefined ? '—' : v / 100);
    const rateFmt = '0.0%';

    const summary = workbook.addWorksheet('Team Summary');
    summary.columns = [
      { header: 'Name', key: 'name', width: 24 },
      { header: 'Email', key: 'email', width: 32 },
      { header: 'System Leads', key: 'systemLeads', width: 14 },
      { header: 'Useful Leads', key: 'usefulLeads', width: 14 },
      { header: 'Useful %', key: 'usefulRate', width: 11 },
      { header: 'Meetings', key: 'meetings', width: 11 },
      { header: 'Meeting % (of useful)', key: 'meetingRate', width: 20 },
      { header: 'Success % (of all leads)', key: 'successRate', width: 22 },
      { header: 'Rank', key: 'rank', width: 8 },
      { header: 'Vs team average', key: 'status', width: 18 },
    ];
    styleHeader(summary);
    const addSummaryRow = (r, label) =>
      summary.addRow({
        name: label || r.name || '—',
        email: label ? '' : r.email,
        systemLeads: r.systemLeads,
        usefulLeads: r.usefulLeads,
        usefulRate: rate(r.usefulRate),
        meetings: r.meetings,
        meetingRate: rate(r.meetingRate),
        successRate: rate(r.successRate),
        rank: r.rank || '',
        status: r.status ? STATUS_TEXT[r.status] : '',
      });
    rows.forEach((r) => addSummaryRow(r));
    addSummaryRow(totals, 'TOTAL').font = { bold: true };
    ['usefulRate', 'meetingRate', 'successRate'].forEach((k) => (summary.getColumn(k).numFmt = rateFmt));

    const dailySheet = workbook.addWorksheet('Daily Progress');
    dailySheet.columns = [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'System Leads', key: 'systemLeads', width: 14 },
      { header: 'Useful Leads', key: 'usefulLeads', width: 14 },
      { header: 'Meetings', key: 'meetings', width: 11 },
      { header: 'Useful %', key: 'usefulRate', width: 11 },
      { header: 'Success %', key: 'successRate', width: 11 },
    ];
    styleHeader(dailySheet);
    daily.forEach((d) =>
      dailySheet.addRow({
        date: d.date,
        systemLeads: d.systemLeads,
        usefulLeads: d.usefulLeads,
        meetings: d.meetings,
        usefulRate: rate(d.usefulRate),
        successRate: rate(d.successRate),
      })
    );
    ['usefulRate', 'successRate'].forEach((k) => (dailySheet.getColumn(k).numFmt = rateFmt));

    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `team-performance_${from}_to_${to}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(Buffer.from(buffer));
  } catch (err) {
    logger.error('admin exportPerformance error:', err);
    return res.status(500).json({ error: 'Failed to export team performance.' });
  }
}

export default {
  getPerformance,
  getMemberPerformance,
  getPerformanceEntries,
  getPerformanceEntriesRange,
  savePerformanceEntries,
  exportPerformance,
};