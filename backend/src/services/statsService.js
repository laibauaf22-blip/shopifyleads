import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';

/**
 * Lifetime dashboard counters (total searches run, total leads found —
 * split by source: Google search vs Shopify Global Catalog). Shown on the
 * public homepage's "Live dashboard" mockup and the stats bar.
 *
 * This is a SEPARATE, deliberately global table from Job/Lead (which are
 * per-user, see leadPersistenceService.js) — every search/lead updates
 * this single shared row regardless of who's logged in (or not), so the
 * homepage always reflects every user's combined activity, not just
 * whoever is currently signed in.
 *
 * BUG FIX: this used to live in a local JSON file
 * (backend/data/stats.json). That worked on a single long-running Node
 * process, but breaks the "combined across everyone" requirement once
 * deployed on Vercel: each serverless function instance gets its own
 * /tmp, so there's no single shared file — counts would reset or diverge
 * per instance/cold-start instead of accumulating globally. Moving this
 * into Postgres (a single singleton row, id=1) fixes that: one shared
 * source of truth that survives restarts/redeploys exactly like the rest
 * of the app's data already does.
 */

const STATS_ID = 1;

const DEFAULT_STATS = {
  totalSearches: 0,
  googleSearches: 0,
  catalogSearches: 0,
  customQuerySearches: 0,
  totalLeads: 0,
  googleLeads: 0,
  catalogLeads: 0,
  customQueryLeads: 0,
};

// Maps a job's `source` ('google' | 'shopify_catalog' | 'custom_query') to
// the Searches-counter column it increments. Anything unrecognized still
// falls back to 'google', matching jobManager.js's own normalization.
function searchesColumn(source) {
  if (source === 'shopify_catalog') return 'catalogSearches';
  if (source === 'custom_query') return 'customQuerySearches';
  return 'googleSearches';
}

// Same mapping, but for the Leads-counter column.
function leadsColumn(source) {
  if (source === 'shopify_catalog') return 'catalogLeads';
  if (source === 'custom_query') return 'customQueryLeads';
  return 'googleLeads';
}

// Creates the singleton row the first time anything touches it; a no-op
// (existing row returned as-is) on every call after that.
async function ensureRow() {
  return prisma.globalStats.upsert({
    where: { id: STATS_ID },
    update: {},
    create: { id: STATS_ID, ...DEFAULT_STATS },
  });
}

export async function recordSearchStarted(source) {
  try {
    await ensureRow();
    await prisma.globalStats.update({
      where: { id: STATS_ID },
      data: {
        totalSearches: { increment: 1 },
        [searchesColumn(source)]: { increment: 1 },
      },
    });
  } catch (err) {
    // A stats hiccup must never break or slow down an actual scrape.
    logger.warn(`Failed to record search started: ${err.message}`);
  }
}

export async function recordLeadFound(source) {
  try {
    await ensureRow();
    await prisma.globalStats.update({
      where: { id: STATS_ID },
      data: {
        totalLeads: { increment: 1 },
        [leadsColumn(source)]: { increment: 1 },
      },
    });
  } catch (err) {
    logger.warn(`Failed to record lead found: ${err.message}`);
  }
}

// Corrects the lifetime counters after the fact — used once a job finishes
// and duplicate stores get removed (dedupeStores in scrapeOrchestrator.js).
// Every store scraped calls recordLeadFound() live, as soon as it's found,
// so the dashboard updates in real time WHILE a search is running. But
// some of those raw hits turn out to be duplicates and get dropped from
// the final results. Without this call the lifetime "Leads found" counter
// would drift upward and stop matching the number of rows actually
// visible in the results table / exported file. `delta` is negative to
// remove leads, e.g. adjustLeads('google', -3).
export async function adjustLeads(source, delta) {
  if (!delta) return;
  try {
    await ensureRow();
    await prisma.globalStats.update({
      where: { id: STATS_ID },
      data: {
        totalLeads: { increment: delta },
        [leadsColumn(source)]: { increment: delta },
      },
    });
    // Never let a counter drift below zero if deltas ever overlap in an
    // unexpected order.
    const row = await prisma.globalStats.findUnique({ where: { id: STATS_ID } });
    const clamp = {};
    if (row.totalLeads < 0) clamp.totalLeads = 0;
    if (row.googleLeads < 0) clamp.googleLeads = 0;
    if (row.catalogLeads < 0) clamp.catalogLeads = 0;
    if (row.customQueryLeads < 0) clamp.customQueryLeads = 0;
    if (Object.keys(clamp).length) {
      await prisma.globalStats.update({ where: { id: STATS_ID }, data: clamp });
    }
  } catch (err) {
    logger.warn(`Failed to adjust leads: ${err.message}`);
  }
}

export async function getStats() {
  try {
    const row = await ensureRow();
    const { id, updatedAt, ...stats } = row;
    return stats;
  } catch (err) {
    logger.warn(`Failed to read stats: ${err.message}`);
    return { ...DEFAULT_STATS };
  }
}

export default { recordSearchStarted, recordLeadFound, adjustLeads, getStats };