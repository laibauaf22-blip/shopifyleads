// ENRICHMENT STORE (Phase 1)
//
// All database reads/writes for the `lead_enrichments` table live here, so
// later phases (site signals, Gemini research, verifier, queue) never write
// Prisma queries of their own. Every function catches its own errors and
// returns null/false instead of throwing — enrichment must NEVER break or
// slow down the main scraping flow.
//
// Status lifecycle:
//   pending  -> created when a Mature lead is saved
//   running  -> claimed by the enrichment worker
//   done     -> all steps finished
//   partial  -> finished, but some parts could not be found/verified
//   failed   -> error after all retries (can be re-queued)
//   skipped  -> not enriched on purpose (AI off, daily limit, not mature...)

import pkg from '@prisma/client';
import prisma from '../../prismaClient.js';
import logger from '../../utils/logger.js';

const { Prisma } = pkg;

export const ENRICHMENT_STATUSES = ['pending', 'running', 'done', 'partial', 'failed', 'skipped'];

// Columns that hold JSON. Prisma needs Prisma.DbNull (not plain null) to
// clear a JSON column, so writes go through toJsonData() below.
const JSON_FIELDS = [
  'address',
  'companySocials',
  'owner',
  'employees',
  'siteAudit',
  'drawbacks',
  'improvements',
  'sources',
  // Phase 9
  'techStack',
  'catalog',
  'traffic',
  'contacts',
];
const PLAIN_FIELDS = ['confidence', 'aiModel', 'tokensUsed', 'websiteDomain'];

function toJsonData(result = {}) {
  const data = {};
  for (const key of JSON_FIELDS) {
    if (result[key] === undefined) continue; // not provided -> keep existing value
    data[key] = result[key] === null ? Prisma.DbNull : result[key];
  }
  for (const key of PLAIN_FIELDS) {
    if (result[key] !== undefined) data[key] = result[key];
  }
  return data;
}

function shortError(err) {
  return String(err?.message || err || 'Unknown error').slice(0, 500);
}

/**
 * Creates a "pending" enrichment row for a lead if it doesn't have one yet.
 * Safe to call many times for the same lead (live-save runs repeatedly).
 * @param {{ id: string, websiteDomain?: string|null }} lead
 */
export async function ensurePendingEnrichment(lead) {
  if (!lead?.id) return null;
  try {
    return await prisma.leadEnrichment.upsert({
      where: { leadId: lead.id },
      create: { leadId: lead.id, websiteDomain: lead.websiteDomain || null },
      update: {},
    });
  } catch (err) {
    logger.warn(`[enrichment] Could not create pending row for lead ${lead.id}: ${shortError(err)}`);
    return null;
  }
}

/**
 * Atomically moves a lead from pending/failed to running. Returns true only
 * for the ONE caller that won the claim, so two workers can never enrich the
 * same lead twice.
 */
export async function claimEnrichment(leadId, { maxAttempts = 3 } = {}) {
  try {
    const res = await prisma.leadEnrichment.updateMany({
      where: {
        leadId,
        status: { in: ['pending', 'failed'] },
        attempts: { lt: maxAttempts },
      },
      data: {
        status: 'running',
        attempts: { increment: 1 },
        startedAt: new Date(),
        error: null,
      },
    });
    return res.count === 1;
  } catch (err) {
    logger.warn(`[enrichment] Claim failed for lead ${leadId}: ${shortError(err)}`);
    return false;
  }
}

/**
 * Saves results. Only the fields you pass are written, so different phases
 * can save their own parts (e.g. siteAudit first, Gemini fields later).
 * @param {string} leadId
 * @param {object} result  any of the JSON/plain fields
 * @param {'running'|'done'|'partial'} status  'running' = save a step, keep going
 */
export async function saveEnrichmentResult(leadId, result, status = 'done') {
  try {
    const data = { ...toJsonData(result), status };
    if (status === 'done' || status === 'partial') data.completedAt = new Date();
    return await prisma.leadEnrichment.update({ where: { leadId }, data });
  } catch (err) {
    logger.warn(`[enrichment] Save failed for lead ${leadId}: ${shortError(err)}`);
    return null;
  }
}

export async function markEnrichmentFailed(leadId, error) {
  try {
    return await prisma.leadEnrichment.update({
      where: { leadId },
      data: { status: 'failed', error: shortError(error), completedAt: new Date() },
    });
  } catch (err) {
    logger.warn(`[enrichment] Could not mark lead ${leadId} failed: ${shortError(err)}`);
    return null;
  }
}

export async function markEnrichmentSkipped(leadId, reason) {
  try {
    return await prisma.leadEnrichment.update({
      where: { leadId },
      data: { status: 'skipped', error: shortError(reason), completedAt: new Date() },
    });
  } catch (err) {
    logger.warn(`[enrichment] Could not mark lead ${leadId} skipped: ${shortError(err)}`);
    return null;
  }
}

/** Puts a lead back in the queue (used by the "Re-run" button later). */
export async function resetEnrichment(leadId) {
  try {
    return await prisma.leadEnrichment.update({
      where: { leadId },
      data: { status: 'pending', attempts: 0, error: null, startedAt: null, completedAt: null },
    });
  } catch (err) {
    logger.warn(`[enrichment] Could not reset lead ${leadId}: ${shortError(err)}`);
    return null;
  }
}

export async function getEnrichmentByLeadId(leadId) {
  try {
    return await prisma.leadEnrichment.findUnique({ where: { leadId } });
  } catch (err) {
    logger.warn(`[enrichment] Read failed for lead ${leadId}: ${shortError(err)}`);
    return null;
  }
}

/** Enrichments for many leads at once (results table), keyed by leadId. */
export async function getEnrichmentsForLeads(leadIds = []) {
  if (!leadIds.length) return {};
  try {
    const rows = await prisma.leadEnrichment.findMany({ where: { leadId: { in: leadIds } } });
    return Object.fromEntries(rows.map((r) => [r.leadId, r]));
  } catch (err) {
    logger.warn(`[enrichment] Bulk read failed: ${shortError(err)}`);
    return {};
  }
}

/**
 * Most recent finished enrichment for the same domain (from any job), if
 * it is newer than maxAgeDays. Lets a repeat lead reuse data for free
 * instead of calling Gemini/Serper again.
 */
export async function findReusableByDomain(websiteDomain, { maxAgeDays = 30 } = {}) {
  if (!websiteDomain) return null;
  try {
    return await prisma.leadEnrichment.findFirst({
      where: {
        websiteDomain,
        status: { in: ['done', 'partial'] },
        completedAt: { gte: new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000) },
      },
      orderBy: { completedAt: 'desc' },
    });
  } catch (err) {
    logger.warn(`[enrichment] Domain lookup failed for ${websiteDomain}: ${shortError(err)}`);
    return null;
  }
}

/** How many enrichments started today (UTC) — for ENRICHMENT_DAILY_LIMIT. */
export async function countEnrichmentsStartedToday() {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  try {
    return await prisma.leadEnrichment.count({ where: { startedAt: { gte: start } } });
  } catch (err) {
    logger.warn(`[enrichment] Daily count failed: ${shortError(err)}`);
    return 0;
  }
}

/** Leads waiting in the queue, oldest first (picked up after a restart). */
export async function listPendingLeadIds(limit = 50) {
  try {
    const rows = await prisma.leadEnrichment.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'asc' },
      take: limit,
      select: { leadId: true },
    });
    return rows.map((r) => r.leadId);
  } catch (err) {
    logger.warn(`[enrichment] Pending list failed: ${shortError(err)}`);
    return [];
  }
}

/**
 * After a crash/restart, rows stuck in "running" would never finish.
 * Puts any row running longer than olderThanMs back to "pending".
 */
export async function resetStuckEnrichments(olderThanMs = 10 * 60 * 1000) {
  try {
    const res = await prisma.leadEnrichment.updateMany({
      where: { status: 'running', startedAt: { lt: new Date(Date.now() - olderThanMs) } },
      data: { status: 'pending' },
    });
    if (res.count) logger.info(`[enrichment] Re-queued ${res.count} stuck enrichment(s).`);
    return res.count;
  } catch (err) {
    logger.warn(`[enrichment] Stuck reset failed: ${shortError(err)}`);
    return 0;
  }
}

/**
 * (Phase 5) Lead fields the enrichment pipeline needs, plus the country of
 * the search that found it (used for phone-number validation).
 */
export async function getLeadForEnrichment(leadId) {
  try {
    return await prisma.lead.findUnique({
      where: { id: leadId },
      select: {
        id: true,
        jobId: true,
        userId: true,
        storeName: true,
        website: true,
        websiteDomain: true,
        phone: true,
        email: true,
        job: { select: { countryCode: true } },
      },
    });
  } catch (err) {
    logger.warn(`[enrichment] Lead read failed for ${leadId}: ${shortError(err)}`);
    return null;
  }
}

/**
 * (Phase 5) Work waiting for the runner, oldest first: every "pending" row,
 * plus "failed" rows that still have attempts left and have rested for at
 * least retryAfterMs (so a retry never starts right after the failure).
 * This is what makes the queue survive a restart and work across the web
 * and worker processes.
 */
export async function listQueuedLeadIds({ limit = 25, maxAttempts = 3, retryAfterMs = 2 * 60 * 1000 } = {}) {
  try {
    const rows = await prisma.leadEnrichment.findMany({
      where: {
        OR: [
          { status: 'pending' },
          {
            status: 'failed',
            attempts: { lt: maxAttempts },
            updatedAt: { lt: new Date(Date.now() - retryAfterMs) },
          },
        ],
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
      select: { leadId: true },
    });
    return rows.map((r) => r.leadId);
  } catch (err) {
    logger.warn(`[enrichment] Queue list failed: ${shortError(err)}`);
    return [];
  }
}

/**
 * (Phase 7) Short rows for the results table: one per enriched lead of a job
 * (only that user's). Keyed by websiteDomain on the frontend.
 */
export async function listEnrichmentSummariesForJob(jobId, userId) {
  try {
    const rows = await prisma.leadEnrichment.findMany({
      where: { lead: { jobId, userId } },
      select: {
        leadId: true,
        websiteDomain: true,
        status: true,
        attempts: true,
        error: true,
        confidence: true,
        owner: true,
        employees: true,
        drawbacks: true,
        improvements: true,
        updatedAt: true,
        lead: { select: { websiteDomain: true } },
      },
    });
    const count = (v) => (Array.isArray(v) ? v.length : 0);
    return rows.map((r) => ({
      leadId: r.leadId,
      websiteDomain: r.lead?.websiteDomain || r.websiteDomain,
      status: r.status,
      attempts: r.attempts,
      error: r.error,
      confidence: r.confidence,
      ownerName: r.owner?.name || null,
      counts: { employees: count(r.employees), drawbacks: count(r.drawbacks), improvements: count(r.improvements) },
      updatedAt: r.updatedAt,
    }));
  } catch (err) {
    logger.warn(`[enrichment] Summary list failed for job ${jobId}: ${shortError(err)}`);
    return [];
  }
}

/**
 * (Phase 7) Full enrichment of ONE lead, only if it belongs to userId.
 * Returns { lead, enrichment } (enrichment may be null) or null if the lead
 * does not exist / is not theirs.
 */
export async function getEnrichmentDetailForUser(leadId, userId) {
  try {
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, userId },
      select: { id: true, jobId: true, storeName: true, website: true, websiteDomain: true, phone: true, email: true },
    });
    if (!lead) return null;
    const enrichment = await prisma.leadEnrichment.findUnique({ where: { leadId } });
    return { lead, enrichment };
  } catch (err) {
    logger.warn(`[enrichment] Detail read failed for lead ${leadId}: ${shortError(err)}`);
    return null;
  }
}