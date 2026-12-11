import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';
import { normalizeDomain } from './dedupe.js';
import guestPreviewLogService from './guestPreviewLogService.js';
import { isMatureLead } from './leadFocusService.js';
import { queueLeadForEnrichment } from './enrichment/enrichmentQueue.js';

// Phase 5: a MATURE lead (real phone AND real email) is handed to the
// enrichment queue the moment it is saved. Fire-and-forget on purpose —
// enrichment must never slow down or break the scrape. Safe to call many
// times for the same lead (the queue ignores repeats).
function maybeEnrichLead(lead, store) {
  if (!lead?.id || !isMatureLead(store)) return;
  queueLeadForEnrichment(lead).catch((err) => {
    logger.warn(`[enrichment] Could not queue lead ${lead.id}: ${err.message}`);
  });
}

/**
 * Persists scrape jobs + their final leads to Postgres (via Prisma) so the
 * upcoming Progress Report page can show permanent, per-user analytics.
 *
 * IMPORTANT: this is a SEPARATE, additive layer. jobManager.js's in-memory
 * job store is untouched — it still powers live polling
 * (/api/scrape/progress) and Socket.IO broadcasts, and still expires after
 * 24h of inactivity exactly as before. This service instead writes a
 * PERMANENT row once a job starts and again once it finishes, so history
 * survives that expiry and a server restart.
 *
 * Guest jobs (job.userId is null — nobody logged in) are never persisted
 * here. The Progress Report is a post-login, per-user feature, so there is
 * nothing to attach a guest job's leads to.
 *
 * Any DB error here is caught and only logged — a Postgres hiccup must
 * never break or slow down an actual scrape.
 */

// Called once, right when a job starts scraping (before any candidate URLs
// are fetched). No-op for guest jobs.
export async function startJobRecord(job) {
  // Logged-out free-preview search: saved to its own table for the admin page.
  if (!job.userId) {
    if (job.guestPreview) await guestPreviewLogService.startGuestSearch(job);
    return null;
  }
  try {
    // The row usually already exists by now: scrapeController.startScrape()
    // creates it up-front via claimJobSlot() (that's what enforces "one
    // active search per user"). So this is idempotent — create only if it's
    // missing (guests aside, e.g. an old in-flight job from before this
    // change), and if the stale-job reaper closed the row out as 'failed'
    // while the job was still waiting in the worker queue, revive it.
    const existing = await prisma.job.findUnique({ where: { id: job.id } });
    if (existing) {
      await prisma.job.updateMany({
        where: { id: job.id, status: 'failed' },
        data: { status: 'running', error: null, completedAt: null },
      });
      return existing;
    }
    return await prisma.job.create({
      data: {
        id: job.id, // reuse the same uuid jobManager.js already generated
        userId: job.userId,
        niche: job.productType || null,
        countryCode: job.countryCode || null,
        countryName: job.countryName || null,
        zipCode: job.zipCode || null,
        zipCodes: Array.isArray(job.zipCodes) ? job.zipCodes : [],
        customQuery: job.customQuery || null,
        rawQuery: job.rawQuery || null,
        source: job.source || null,
        productType: job.productType || null,
        status: 'running',
      },
    });
  } catch (err) {
    logger.warn(`[job ${job.id}] Failed to create DB job record: ${err.message}`);
    return null;
  }
}

// ---------------------------------------------------------------------------
// One active search per user
// ---------------------------------------------------------------------------
// A job row counts as "active" while its status is one of these AND it has
// shown a sign of life (updatedAt heartbeat) within JOB_HEARTBEAT_STALE_MS.
// The heartbeat is what lets us tell a genuinely running job apart from a
// zombie left behind by a crashed/restarted dyno (see
// touchJobHeartbeat() + jobReconciliationService.js).
export const ACTIVE_DB_STATUSES = ['running', 'pending', 'searching', 'scraping'];
export const JOB_HEARTBEAT_STALE_MS = 10 * 60 * 1000;

// Atomically checks "does this user already have an active job?" and, if
// not, creates the job's DB row — so a second request (double-click, a
// second browser tab, a retry) can never slip through between the check and
// the insert. A per-user Postgres advisory lock serializes concurrent
// attempts for the SAME user across every process (web dyno, worker dyno),
// without blocking any other user.
//
// Returns { ok: true } when the slot was claimed, or
// { ok: false, existing } when the user already has an active job.
// If the DB itself is unreachable it fails OPEN ({ ok: true, skipped: true })
// so a Postgres hiccup never stops searches from starting at all (same
// "DB errors never break a scrape" rule as the rest of this file).
export async function claimJobSlot({
  jobId,
  userId,
  niche,
  countryCode,
  countryName,
  zipCode,
  zipCodes,
  customQuery,
  rawQuery,
  source,
  productType,
}) {
  if (!userId) return { ok: true, skipped: true };
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'job-slot:' + userId}))`;

      const cutoff = new Date(Date.now() - JOB_HEARTBEAT_STALE_MS);
      const existing = await tx.job.findFirst({
        where: { userId, status: { in: ACTIVE_DB_STATUSES }, updatedAt: { gte: cutoff } },
        orderBy: { createdAt: 'desc' },
        select: { id: true, status: true, source: true, countryName: true, createdAt: true },
      });
      if (existing) return { ok: false, existing };

      await tx.job.create({
        data: {
          id: jobId,
          userId,
          niche: niche || productType || null,
          countryCode: countryCode || null,
          countryName: countryName || null,
          zipCode: zipCode || null,
          zipCodes: Array.isArray(zipCodes) ? zipCodes : [],
          customQuery: customQuery || null,
          rawQuery: rawQuery || null,
          source: source || null,
          productType: productType || null,
          status: 'running',
        },
      });
      return { ok: true };
    });
  } catch (err) {
    logger.error(`[claimJobSlot] DB error for user ${userId} — allowing the job to start without the per-user check: ${err.message}`);
    return { ok: true, skipped: true };
  }
}

// Frees the slot claimJobSlot() took, for a job that never actually started
// (e.g. createJob() threw right after the claim).
export async function releaseJobSlot(jobId, reason) {
  try {
    await prisma.job.updateMany({
      where: { id: jobId, status: { in: ACTIVE_DB_STATUSES } },
      data: { status: 'failed', error: reason || 'Job could not be started.', completedAt: new Date() },
    });
  } catch (err) {
    logger.warn(`[job ${jobId}] Failed to release job slot: ${err.message}`);
  }
}

// Heartbeat — bumps updatedAt on an active job. Called every minute by the
// process that owns the job (see scrapeOrchestrator.runScrapeJob, and
// scrapeController for a job still waiting in the worker queue). If that
// process dies, the heartbeat stops, the row goes stale, and the reaper in
// jobReconciliationService.js closes it out — so a dead job can never block
// a user's next search or sit on "Running" forever.
export async function touchJobHeartbeat(jobId) {
  try {
    await prisma.job.updateMany({
      where: { id: jobId, status: { in: ACTIVE_DB_STATUSES } },
      data: { updatedAt: new Date() },
    });
  } catch (err) {
    logger.warn(`[job ${jobId}] Heartbeat update failed: ${err.message}`);
  }
}

// Called when the user hits Cancel, so the slot frees up immediately (the
// scraping loop may take a while to notice the cancel and write its own
// final status; if it later writes its own 'cancelled' that's fine).
export async function markJobCancelled(jobId) {
  try {
    await prisma.job.updateMany({
      where: { id: jobId, status: { in: ACTIVE_DB_STATUSES } },
      data: { status: 'cancelled', completedAt: new Date() },
    });
  } catch (err) {
    logger.warn(`[job ${jobId}] Failed to mark DB job cancelled: ${err.message}`);
  }
}

// One consistent rule, used everywhere: a lead only counts as "failed" when
// it has NEITHER a phone number NOR an email — i.e. the scrape came back
// with nothing usable at all. If at least one of the two was found, it's
// still a "success" (partial contact info is still a usable lead). Non-
// Shopify candidates and totally unreachable URLs never reach this
// function at all — storeScraper.js already returns null for those and
// they're rejected before persistence, matching the README's existing
// "non-Shopify candidates are not kept" behavior. (This is the "reject vs.
// fail" decision the PDF guide asks to make once and keep consistent.)
function classifyLead(store) {
  const phoneMissing = !store.phoneNumber || store.phoneNumber === 'Not found';
  const emailMissing = !store.email || store.email === 'Not found';

  if (phoneMissing && emailMissing) {
    return { status: 'failed', failureReason: 'PHONE_NOT_FOUND,EMAIL_NOT_FOUND' };
  }
  return { status: 'success', failureReason: null };
}

// Called live, right after EACH store finishes scraping (see
// scrapeOrchestrator.js) — well before the job's own end-of-run
// dedupeStores()/filterAuthenticContacts() pass. Because this runs before
// that cleanup, it's possible for two different candidate URLs in the SAME
// job to turn out to be the same underlying store (e.g. the homepage and a
// deep collection-page URL); upserting on (jobId, websiteDomain) — see
// schema.prisma — collapses those into one row instead of creating a
// duplicate. finalizeJobResults() below still runs at job-end and
// overwrites this row with the FINAL, authoritative values (in case a
// later stage found a phone/email this pass missed, or an authenticity
// check blanked one out) — so this function's only job is to get
// something into the DB/Sheet as fast as possible, not to be the last
// word on any given lead.
//
// No-op for guest jobs (job.userId is null) — completely mirrors
// startJobRecord()/finalizeJobResults() above. Any DB error is only
// logged; a live-save hiccup on one store must never interrupt the scrape
// loop for the rest of the job (see how this is called — fire-and-forget,
// not awaited inline with the scrape itself).
//
// NOTE: because this saves the RAW per-store result (pre-dedupe, pre-
// authenticity-filtering), a store that later gets dropped entirely by
// dedupeStores() (an exact duplicate) or has its phone/email cleared by
// filterAuthenticContacts() (a shared/inauthentic contact) will still sit
// in the DB/Sheet as it looked live, UNTIL/UNLESS that same URL resolves
// to the same jobId+websiteDomain again and finalizeJobResults() corrects
// it. A store that's dropped by dedupe entirely (not present in the final
// `authentic` array at all) is NOT retroactively removed from the DB/Sheet
// by finalize — it simply never gets updated again. This is the accepted
// trade-off of true live/instant persistence instead of end-of-job-only
// saving.
export async function saveLeadLive(job, store) {
  if (!job.userId) return null;
  if (!store?.websiteUrl) return null;

  const websiteDomain = normalizeDomain(store.websiteUrl);
  const { status: leadStatus, failureReason } = classifyLead(store);
  const commonFields = {
    storeName: store.storeName || null,
    website: store.websiteUrl || null,
    phone: store.phoneNumber === 'Not found' ? null : store.phoneNumber,
    email: store.email === 'Not found' ? null : store.email,
    source: store.leadSource || job.source || null,
    status: leadStatus,
    failureReason,
  };

  try {
    const saved = await prisma.lead.upsert({
      where: { jobId_websiteDomain: { jobId: job.id, websiteDomain } },
      create: {
        userId: job.userId,
        jobId: job.id,
        websiteDomain,
        savedTo: ['database'],
        ...commonFields,
      },
      update: commonFields,
    });
    maybeEnrichLead(saved, store);
    return saved;
  } catch (err) {
    logger.warn(`[job ${job.id}] Live-save failed for ${store.websiteUrl}: ${err.message}`);
    return null;
  }
}

// Called live, once per unique domain, right alongside saveLeadLive() (see
// scrapeOrchestrator.js's liveSaveStore()) — keeps the DB `jobs` row's
// leadsFound/successfulCount/failedCount counters moving DURING the scrape,
// instead of stuck at 0 until the job finishes. Before this existed, the
// admin dashboard's "Recent Searches" table (which reads these columns
// straight from Postgres — see adminController.js#computeQueries) showed
// "Running" / "0 leads" for a job's ENTIRE runtime (jobs here can run 9-10
// hours), even though the Google Sheet and the `leads` table were already
// updating live — because finalizeJobResults() below only ever writes
// these columns ONCE, at the very end.
//
// Uses Prisma's atomic `increment` (not read-modify-write) so concurrent
// stores finishing around the same moment can't race/clobber each other.
// finalizeJobResults() still runs at job-end and OVERWRITES these columns
// with the final, authoritative, post-dedupe count — so if this live
// counter ends up briefly higher than the true final count (e.g. an exact
// duplicate domain found via two candidate URLs, later collapsed by
// dedupeStores()), it self-corrects the moment the job completes. No-op for
// guest jobs, same as every other function here.
export async function bumpJobLeadsFoundLive(job, store) {
  if (!job.userId) return null;
  const { status: leadStatus } = classifyLead(store);
  try {
    return await prisma.job.update({
      where: { id: job.id },
      data: {
        leadsFound: { increment: 1 },
        successfulCount: { increment: leadStatus === 'success' ? 1 : 0 },
        failedCount: { increment: leadStatus === 'failed' ? 1 : 0 },
      },
    });
  } catch (err) {
    logger.warn(`[job ${job.id}] Live leadsFound increment failed for ${store.websiteUrl}: ${err.message}`);
    return null;
  }
}

// Called once, at the very end of a job, with the FINAL result set — i.e.
// AFTER dedupeStores()/filterAuthenticContacts() have already run in
// scrapeOrchestrator.js. This is the AUTHORITATIVE pass: it upserts (not
// createMany) on the same (jobId, websiteDomain) key saveLeadLive() above
// uses, so it corrects/overwrites whatever the live save wrote — filling
// in a phone/email that turned up later, or reflecting a status flip from
// an authenticity check — rather than erroring on rows that already exist.
// A store present in `finalStores` always ends up matching the final
// results table/export exactly, regardless of what its live-saved row
// looked like mid-scrape. No-op for guest jobs.
export async function finalizeJobResults(job, finalStores, { status, error } = {}) {
  if (!job.userId) {
    if (job.guestPreview) await guestPreviewLogService.finishGuestSearch(job, finalStores, { status, error });
    return;
  }

  const classified = finalStores.map((store) => ({ store, ...classifyLead(store) }));
  const successfulCount = classified.filter((c) => c.status === 'success').length;
  const failedCount = classified.filter((c) => c.status === 'failed').length;

  try {
    if (classified.length > 0) {
      await Promise.all(
        classified.map(({ store, status: leadStatus, failureReason }) => {
          if (!store.websiteUrl) return null;
          const websiteDomain = normalizeDomain(store.websiteUrl);
          const commonFields = {
            storeName: store.storeName || null,
            website: store.websiteUrl || null,
            phone: store.phoneNumber === 'Not found' ? null : store.phoneNumber,
            email: store.email === 'Not found' ? null : store.email,
            source: store.leadSource || job.source || null,
            status: leadStatus,
            failureReason,
          };
          return prisma.lead
            .upsert({
              where: { jobId_websiteDomain: { jobId: job.id, websiteDomain } },
              create: {
                userId: job.userId,
                jobId: job.id,
                websiteDomain,
                savedTo: ['database'],
                ...commonFields,
              },
              update: commonFields,
            })
            .then((lead) => {
              maybeEnrichLead(lead, store);
              return lead;
            })
            .catch((err) => {
              logger.warn(`[job ${job.id}] Failed to finalize lead for ${store.websiteUrl}: ${err.message}`);
              return null;
            });
        })
      );
    }

    await prisma.job.update({
      where: { id: job.id },
      data: {
        status,
        error: error || null,
        successfulCount,
        failedCount,
        savedCount: classified.length,
        leadsFound: classified.length,
        completedAt: new Date(),
      },
    });
  } catch (err) {
    logger.warn(`[job ${job.id}] Failed to persist final leads/job record: ${err.message}`);
  }
}

// Saves the per-ZIP outcome of a ZIP-batch job ({ [zip]: { status, leads,
// found, processed, error } }) into jobs.zipResults so the Progress Report's
// detail view can show which ZIPs finished (green) and which didn't (red),
// even after the job was cancelled / failed / the server restarted.
// Writes for the same job are chained so an older snapshot can never land
// after a newer one. Fire-and-forget safe: errors are only logged.
const zipSaveChains = new Map();
export function saveZipResults(jobId, zipResults) {
  if (!jobId || !zipResults) return Promise.resolve(null);
  const snapshot = JSON.parse(JSON.stringify(zipResults));
  const prev = zipSaveChains.get(jobId) || Promise.resolve();
  const next = prev
    .then(() => prisma.job.updateMany({ where: { id: jobId }, data: { zipResults: snapshot } }))
    .catch((err) => {
      logger.warn(`[job ${jobId}] Failed to save ZIP results: ${err.message}`);
      return null;
    })
    .finally(() => {
      if (zipSaveChains.get(jobId) === next) zipSaveChains.delete(jobId);
    });
  zipSaveChains.set(jobId, next);
  return next;
}

// Called for jobs that stop BEFORE any scraping happens (no search provider
// configured, search itself failed, or cancelled pre-scrape) — there are no
// leads to save, just a terminal status. No-op for guest jobs.
export async function finalizeJobStatus(job, { status, error } = {}) {
  if (!job.userId) {
    if (job.guestPreview) await guestPreviewLogService.finishGuestSearch(job, [], { status, error });
    return;
  }
  try {
    await prisma.job.update({
      where: { id: job.id },
      data: { status, error: error || null, completedAt: new Date() },
    });
  } catch (err) {
    logger.warn(`[job ${job.id}] Failed to update DB job status: ${err.message}`);
  }
}

// Called AFTER an export to an external destination (Excel download,
// Google Sheets) has already succeeded — never before. `userId` is the
// currently logged-in user performing the export (req.user.id); no-op if
// nobody is logged in, since export_history.userId is required. A DB
// hiccup here is only logged — it never breaks the actual download/export
// the user is waiting on.
export async function recordExport({ userId, jobId, destination, recordCount, status = 'success' }) {
  if (!userId || !jobId) return null;
  try {
    return await prisma.exportHistory.create({
      data: { userId, jobId, destination, recordCount: recordCount || 0, status },
    });
  } catch (err) {
    logger.warn(`[job ${jobId}] Failed to record export history (${destination}): ${err.message}`);
    return null;
  }
}

export default {
  startJobRecord,
  claimJobSlot,
  releaseJobSlot,
  touchJobHeartbeat,
  markJobCancelled,
  ACTIVE_DB_STATUSES,
  JOB_HEARTBEAT_STALE_MS,
  saveLeadLive,
  bumpJobLeadsFoundLive,
  finalizeJobResults,
  finalizeJobStatus,
  recordExport,
  saveZipResults,
};