import ExcelJS from 'exceljs';
import prisma from '../prismaClient.js';
import config from '../config.js';
import logger from '../utils/logger.js';
import emailService from './emailService.js';

/**
 * DB size monitor — protects the `leads` table from growing unbounded on
 * a small (e.g. free/hobby-tier) Postgres plan.
 *
 * Runs on a plain setInterval (see startDbMonitor() below), every
 * config.dbMonitorIntervalMs (default 15 minutes). Each tick only ever
 * does a single prisma.lead.count() — cheap even at hundreds of thousands
 * of rows — and does nothing further unless one of three thresholds is
 * crossed:
 *
 *   1. config.dbWarningThreshold (default 90,000 rows): sends the FIRST
 *      admin warning email via emailService.sendAdminAlert(). Guarded by
 *      SystemState.warning90kSentAt (see schema.prisma) — a DB flag, not
 *      an in-memory one, so it survives restarts/redeploys and a dyno
 *      cycling doesn't cause duplicate warnings.
 *
 *   2. config.dbFinalWarningThreshold (default: export threshold - 2,000):
 *      sends a SECOND, more urgent admin warning shortly before the
 *      export+clear actually happens. Guarded by
 *      SystemState.finalWarningSentAt the same way.
 *
 *   3. config.dbExportThreshold (default 99,000 rows): exports EVERY Lead
 *      row to an .xlsx (via ExcelJS, in-memory buffer — no temp file),
 *      emails it to the admin as an attachment, and ONLY THEN deletes the
 *      Lead rows. Job rows are never touched, so job history / the
 *      Progress Report / Search History / Admin Dashboard's KPIs and
 *      charts all keep showing their full, real, all-time numbers — those
 *      are computed from the `jobs` table's own leadsFound/successfulCount
 *      /failedCount counters (see analyticsController.js and
 *      adminController.js), not by counting `leads` rows, specifically so
 *      clearing the leads table never resets any live/historical count.
 *      Both warning flags are reset to null here too, so they're free to
 *      fire again next time the table refills.
 *
 * Any failure (DB error, Gmail down, etc.) is only ever logged — this
 * background job must never crash the server or block a scrape in
 * progress. Completely safe to run with Gmail unconfigured: the emails
 * just won't send (emailService already no-ops in that case) but the
 * export + delete step still happens, so the DB is protected either way.
 */

// Ensures the SystemState singleton row exists (id is always 1 — same
// pattern as the GlobalStats model). Safe to call every tick; upsert is a
// no-op write once the row already exists.
async function getOrCreateSystemState() {
  return prisma.systemState.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {},
  });
}

async function sendWarningEmail(leadCount) {
  const subject = `⚠️ Leads table at ${leadCount.toLocaleString()} rows`;
  const text =
    `The leads table has reached ${leadCount.toLocaleString()} rows ` +
    `(warning threshold: ${config.dbWarningThreshold.toLocaleString()}).\n\n` +
    `You'll get one more, more urgent warning at ${config.dbFinalWarningThreshold.toLocaleString()} rows, ` +
    `then at ${config.dbExportThreshold.toLocaleString()} rows the table will be ` +
    `automatically exported to Excel, emailed to you, and then cleared ` +
    `(Job records — search history, progress report, dashboard totals — are ` +
    `never touched, only the raw Lead rows are removed).\n\n` +
    `No action is required unless you want to export/clear it sooner yourself.`;
  await emailService.sendAdminAlert({ subject, text });
}

async function sendFinalWarningEmail(leadCount) {
  const subject = `🚨 Final warning — leads table at ${leadCount.toLocaleString()} rows`;
  const text =
    `The leads table has reached ${leadCount.toLocaleString()} rows.\n\n` +
    `At ${config.dbExportThreshold.toLocaleString()} rows (very soon), it will be ` +
    `automatically exported to Excel, emailed to you, and then cleared.\n\n` +
    `This is the second and final heads-up before that happens automatically.`;
  await emailService.sendAdminAlert({ subject, text });
}

// The export is written as several smaller .xlsx files ("parts") of this many
// rows each, instead of one giant workbook.
//
// Why: the server runs with --max-old-space-size=160 (see package.json). The
// old version loaded all ~99k rows into one array and built ONE workbook in
// memory, which blew past that 160 MB heap ("JavaScript heap out of memory")
// and crashed the dyno in a loop (every restart retried it 30s after boot and
// crashed again). Building one 2,500-row part at a time keeps memory small and
// flat — each part is turned into a Buffer and its workbook is then freed
// before the next one starts. All parts are attached to the same email.
const EXPORT_PART_ROWS = 2500;

const BACKUP_COLUMNS = [
  { header: 'Lead ID', key: 'id', width: 38 },
  { header: 'Job ID', key: 'jobId', width: 38 },
  { header: 'User ID', key: 'userId', width: 10 },
  { header: 'Store Name', key: 'storeName', width: 30 },
  { header: 'Website', key: 'website', width: 40 },
  { header: 'Phone', key: 'phone', width: 20 },
  { header: 'Email', key: 'email', width: 30 },
  { header: 'Source', key: 'source', width: 16 },
  { header: 'Status', key: 'status', width: 12 },
  { header: 'Failure Reason', key: 'failureReason', width: 28 },
  { header: 'Created At', key: 'createdAt', width: 22 },
];

// Builds one single-sheet .xlsx Buffer from a slice of Lead rows.
// Kept separate from exportService.js's buildExcelBuffer() because that
// function's columns are shaped for a per-JOB scrape result, while this exports
// the raw `leads` DB table across ALL jobs/users (Prisma's Lead model fields).
async function buildLeadsBackupBuffer(leads) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Shopify Leads Scraper (DB auto-export)';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Leads Backup');
  sheet.columns = BACKUP_COLUMNS;

  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } };

  leads.forEach((lead) => {
    sheet.addRow({
      id: lead.id,
      jobId: lead.jobId,
      userId: lead.userId,
      storeName: lead.storeName,
      website: lead.website,
      phone: lead.phone,
      email: lead.email,
      source: lead.source,
      status: lead.status,
      failureReason: lead.failureReason,
      createdAt: lead.createdAt ? lead.createdAt.toISOString() : '',
    });
  });

  sheet.autoFilter = { from: 'A1', to: 'K1' };
  return workbook.xlsx.writeBuffer();
}

// Reads every Lead row created up to `cutoff` in pages of EXPORT_PART_ROWS and
// returns the finished .xlsx parts ({ filename, content }) plus the row count.
async function buildLeadsBackupParts(cutoff) {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const parts = [];
  let exported = 0;
  let cursorId = null;

  for (;;) {
    const leads = await prisma.lead.findMany({
      where: { createdAt: { lte: cutoff } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: EXPORT_PART_ROWS,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      select: {
        id: true,
        jobId: true,
        userId: true,
        storeName: true,
        website: true,
        phone: true,
        email: true,
        source: true,
        status: true,
        failureReason: true,
        createdAt: true,
      },
    });
    if (leads.length === 0) break;

    const content = await buildLeadsBackupBuffer(leads);
    parts.push({ content });
    exported += leads.length;
    cursorId = leads[leads.length - 1].id;
    if (leads.length < EXPORT_PART_ROWS) break;
  }

  const total = parts.length;
  return {
    exported,
    attachments: parts.map((part, i) => ({
      filename:
        total > 1
          ? `leads-backup-${dateStamp}-part-${i + 1}-of-${total}.xlsx`
          : `leads-backup-${dateStamp}.xlsx`,
      content: part.content,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })),
  };
}

async function exportAndClearLeads(leadCount) {
  logger.info(`dbMonitorService: exporting and clearing ${leadCount.toLocaleString()} lead rows...`);

  // Only rows that exist right now are exported AND deleted. Leads saved by a
  // scrape while the export is running have a later createdAt, so they are
  // never deleted without having been backed up.
  const cutoff = new Date();
  const { exported, attachments } = await buildLeadsBackupParts(cutoff);

  const subject = `📦 Leads table auto-exported and cleared (${exported.toLocaleString()} rows)`;
  const text =
    `The leads table reached ${leadCount.toLocaleString()} rows ` +
    `(export threshold: ${config.dbExportThreshold.toLocaleString()}).\n\n` +
    `${exported.toLocaleString()} rows were exported to the attached ` +
    `${attachments.length > 1 ? `${attachments.length} files (${EXPORT_PART_ROWS.toLocaleString()} rows each, in order)` : 'file'}, ` +
    `then removed from the database. Job records were NOT touched — only the Lead rows.`;

  await emailService.sendAdminAlert({ subject, text, attachments });

  // Only Lead rows are deleted — Job rows (and every other table) are
  // untouched, so job history / Progress Report analytics keep working.
  await prisma.lead.deleteMany({ where: { createdAt: { lte: cutoff } } });

  await prisma.systemState.update({
    where: { id: 1 },
    data: {
      warning90kSentAt: null, // free to warn again once the table refills
      finalWarningSentAt: null,
      lastAutoExportAt: new Date(),
      lastAutoExportCount: exported,
    },
  });

  logger.info(`dbMonitorService: export + clear complete (${exported.toLocaleString()} rows removed).`);
}

export async function checkDatabaseSize() {
  const leadCount = await prisma.lead.count();

  if (leadCount >= config.dbExportThreshold) {
    await exportAndClearLeads(leadCount);
    return;
  }

  if (leadCount >= config.dbFinalWarningThreshold) {
    const state = await getOrCreateSystemState();
    if (!state.finalWarningSentAt) {
      await sendFinalWarningEmail(leadCount);
      await prisma.systemState.update({
        where: { id: 1 },
        data: { finalWarningSentAt: new Date() },
      });
      logger.info(`dbMonitorService: final warning email sent at ${leadCount.toLocaleString()} rows.`);
    }
    return;
  }

  if (leadCount >= config.dbWarningThreshold) {
    const state = await getOrCreateSystemState();
    if (!state.warning90kSentAt) {
      await sendWarningEmail(leadCount);
      await prisma.systemState.update({
        where: { id: 1 },
        data: { warning90kSentAt: new Date() },
      });
      logger.info(`dbMonitorService: warning email sent at ${leadCount.toLocaleString()} rows.`);
    }
  }
}

let intervalHandle = null;

// Starts the recurring check. Safe to call once at server startup; a
// second call is a no-op if the interval is already running. Every tick
// is wrapped so a single failed check (DB blip, Gmail error) never stops
// future ticks from running.
export function startDbMonitor() {
  if (intervalHandle) return;

  const runCheck = () => {
    checkDatabaseSize().catch((err) => {
      logger.warn(`dbMonitorService: check failed: ${err.message}`);
    });
  };

  logger.info(
    `dbMonitorService: starting (every ${Math.round(config.dbMonitorIntervalMs / 60000)} min, ` +
      `warn at ${config.dbWarningThreshold.toLocaleString()}, ` +
      `final warning at ${config.dbFinalWarningThreshold.toLocaleString()}, ` +
      `export+clear at ${config.dbExportThreshold.toLocaleString()}).`
  );

  // Run once shortly after boot (not instantly, so it doesn't compete with
  // the rest of server startup) instead of waiting a full interval for the
  // first check.
  setTimeout(runCheck, 30 * 1000);
  intervalHandle = setInterval(runCheck, config.dbMonitorIntervalMs);
}

export function stopDbMonitor() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}

export default { checkDatabaseSize, startDbMonitor, stopDbMonitor };