import { randomUUID } from 'crypto';
import prisma from '../prismaClient.js';
import config from '../config.js';
import logger from '../utils/logger.js';
import jobManager from '../jobs/jobManager.js';
import { runScrapeJob } from './scrapeOrchestrator.js';
import queueService from './queueService.js';
import leadPersistenceService from './leadPersistenceService.js';
import { isAllowed } from './allowedEmailService.js';
import { validateZipCodes } from '../utils/zipValidation.js';

/**
 * "Queued search" = an OPTIONAL extra Shopify search a user can line up while
 * their current search is still running.
 *
 * How it works
 *  - The user adds a search from the Queue popup on the Leads page. It is only
 *    stored in the `queued_searches` table (status 'pending') — nothing runs yet.
 *  - A small scheduler (startQueuedSearchScheduler, started from index.js) wakes
 *    up every 30s. For every user that has a pending queued search it checks:
 *      1. the user has NO active search right now, and
 *      2. their last search finished at least QUEUED_SEARCH_DELAY_MINUTES ago
 *         (default 10).
 *    When both are true, it starts the OLDEST pending search for that user
 *    through exactly the same path as the normal "Start Scraping" button
 *    (claimJobSlot -> jobManager.createJob -> worker queue / in-process run),
 *    so live saving to the database + Google Sheet works unchanged.
 *  - Everything lives in Postgres, so it keeps working when the user closes the
 *    browser or goes home, and survives a server restart.
 *
 * The existing "one active search per user" rule is untouched: a queued search
 * only ever starts through claimJobSlot, and if the user starts something by
 * hand first, the queued one simply keeps waiting.
 */

const TICK_MS = 30 * 1000;
const STARTING_STALE_MS = 2 * 60 * 1000;
const QUEUED_HEARTBEAT_MS = 60 * 1000;
const QUEUED_HEARTBEAT_MAX_MS = 6 * 60 * 60 * 1000;
const COUNTRY_CODE_REGEX = /^\+\d{1,4}$/;

function intFromEnv(value, fallback, { min, max }) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

// Minutes to wait after the user's previous search finished. 0 = start right away.
export const QUEUE_DELAY_MINUTES = intFromEnv(process.env.QUEUED_SEARCH_DELAY_MINUTES, 10, { min: 0, max: 240 });
// Max searches one user can keep waiting at the same time.
export const QUEUE_MAX_PENDING = intFromEnv(process.env.QUEUED_SEARCH_MAX_PENDING, 5, { min: 1, max: 20 });
const DELAY_MS = QUEUE_DELAY_MINUTES * 60 * 1000;

function sanitizeText(value, max) {
  if (!value || typeof value !== 'string') return '';
  return value.trim().replace(/[<>]/g, '').slice(0, max);
}

// Same validation rules as scrapeController.startScrape, limited to the
// "Shopify lead generation" form (Google + Shopify Catalog sources).
function normalizePayload(body = {}) {
  const source = body.source === 'shopify_catalog' ? 'shopify_catalog' : 'google';

  if (!body.countryCode || !COUNTRY_CODE_REGEX.test(String(body.countryCode).trim())) {
    return { error: 'A valid "countryCode" is required in the format "+1", "+44", "+92".' };
  }

  const { zipCodes, error: zipError } = validateZipCodes(body.zipCodes);
  if (zipError) return { error: zipError };

  const productType = sanitizeText(body.productType, 100);
  if (source === 'shopify_catalog' && !productType) {
    return { error: 'A niche is required for "Search by Shopify Catalog".' };
  }

  const rawQuery =
    source === 'google' && typeof body.rawQuery === 'string'
      ? sanitizeText(body.rawQuery, 300).replace(/\s+/g, ' ')
      : '';

  return {
    payload: {
      source,
      countryCode: String(body.countryCode).trim(),
      countryName: sanitizeText(body.countryName, 100),
      zipCode: sanitizeText(body.zipCode, 100),
      zipCodes,
      productType,
      rawQuery,
    },
  };
}

function buildLabel(p) {
  const place = p.countryName || p.countryCode;
  const where =
    p.zipCodes.length > 0 ? `${p.zipCodes.length} ZIP code${p.zipCodes.length > 1 ? 's' : ''}` : p.zipCode || '';
  return [p.productType || 'No niche', place, where, p.source === 'shopify_catalog' ? 'Catalog' : 'Google']
    .filter(Boolean)
    .join(' · ');
}

// Is this user busy right now / when can their next search start?
async function getUserGate(userId) {
  const cutoff = new Date(Date.now() - leadPersistenceService.JOB_HEARTBEAT_STALE_MS);
  const [active, last] = await Promise.all([
    prisma.job.findFirst({
      where: {
        userId,
        status: { in: leadPersistenceService.ACTIVE_DB_STATUSES },
        updatedAt: { gte: cutoff },
      },
      select: { id: true },
    }),
    prisma.job.findFirst({
      where: { userId, completedAt: { not: null } },
      orderBy: { completedAt: 'desc' },
      select: { completedAt: true },
    }),
  ]);
  return {
    activeJob: !!active,
    cooldownEndsAt: last?.completedAt ? new Date(last.completedAt.getTime() + DELAY_MS) : null,
  };
}

export async function addQueuedSearch(user, body) {
  const { payload, error } = normalizePayload(body);
  if (error) return { ok: false, status: 400, error };

  const pending = await prisma.queuedSearch.count({ where: { userId: user.id, status: 'pending' } });
  if (pending >= QUEUE_MAX_PENDING) {
    return {
      ok: false,
      status: 409,
      error: `You can keep up to ${QUEUE_MAX_PENDING} searches waiting. Remove one or wait for it to start.`,
    };
  }

  const item = await prisma.queuedSearch.create({
    data: { userId: user.id, label: buildLabel(payload), payload },
  });
  return { ok: true, item };
}

export async function removeQueuedSearch(user, id) {
  const row = await prisma.queuedSearch.findFirst({ where: { id, userId: user.id } });
  if (!row) return { ok: false, status: 404, error: 'Queued search not found.' };
  if (row.status === 'starting') {
    return { ok: false, status: 409, error: 'This search is starting right now.' };
  }
  // Only removes the queue entry — a search that already started keeps running
  // and its leads/history are untouched.
  await prisma.queuedSearch.delete({ where: { id: row.id } });
  return { ok: true };
}

export async function listQueuedSearches(user) {
  const [pendingRows, recentRows, gate] = await Promise.all([
    prisma.queuedSearch.findMany({
      where: { userId: user.id, status: { in: ['pending', 'starting'] } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.queuedSearch.findMany({
      where: { userId: user.id, status: { in: ['started', 'failed'] } },
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
    getUserGate(user.id),
  ]);

  const rows = [...pendingRows, ...recentRows];
  const jobIds = rows.map((r) => r.jobId).filter(Boolean);
  const jobs = jobIds.length
    ? await prisma.job.findMany({
        where: { id: { in: jobIds } },
        select: { id: true, status: true, leadsFound: true, completedAt: true },
      })
    : [];
  const jobById = new Map(jobs.map((j) => [j.id, j]));

  return {
    delayMinutes: QUEUE_DELAY_MINUTES,
    maxPending: QUEUE_MAX_PENDING,
    hasActiveJob: gate.activeJob,
    cooldownEndsAt: gate.cooldownEndsAt,
    items: rows.map((r) => {
      const job = r.jobId ? jobById.get(r.jobId) : null;
      return {
        id: r.id,
        label: r.label,
        status: r.status,
        error: r.error,
        createdAt: r.createdAt,
        startedAt: r.startedAt,
        jobId: r.jobId,
        jobStatus: job?.status || null,
        leadsFound: job?.leadsFound ?? null,
      };
    }),
  };
}

// A job handed to the worker queue isn't running anywhere yet, so keep its DB
// row alive from this process until a worker picks it up (same idea as
// scrapeController.keepQueuedJobAlive).
function keepQueuedJobAlive(jobId) {
  const startedAt = Date.now();
  const timer = setInterval(async () => {
    try {
      const fresh = await jobManager.getFreshJob(jobId);
      if (!fresh || fresh.status !== 'pending' || Date.now() - startedAt > QUEUED_HEARTBEAT_MAX_MS) {
        clearInterval(timer);
        return;
      }
      await leadPersistenceService.touchJobHeartbeat(jobId);
    } catch {
      // best-effort only
    }
  }, QUEUED_HEARTBEAT_MS);
  if (typeof timer.unref === 'function') timer.unref();
}

async function startQueuedRow(row) {
  // Atomic claim so two ticks / two processes can never start the same row.
  const claimed = await prisma.queuedSearch.updateMany({
    where: { id: row.id, status: 'pending' },
    data: { status: 'starting' },
  });
  if (claimed.count !== 1) return;

  const backToPending = () =>
    prisma.queuedSearch.updateMany({ where: { id: row.id, status: 'starting' }, data: { status: 'pending' } });

  const user = await prisma.user.findUnique({ where: { id: row.userId } });
  if (!user || !(await isAllowed(user.email))) {
    await prisma.queuedSearch.update({
      where: { id: row.id },
      data: { status: 'failed', error: 'Account is no longer active.' },
    });
    return;
  }

  const p = row.payload || {};
  const newJobId = randomUUID();

  const claim = await leadPersistenceService.claimJobSlot({
    jobId: newJobId,
    userId: user.id,
    countryCode: p.countryCode,
    countryName: p.countryName || '',
    zipCode: p.zipCode || '',
    zipCodes: Array.isArray(p.zipCodes) ? p.zipCodes : [],
    rawQuery: p.rawQuery || '',
    source: p.source,
    productType: p.productType || '',
  });
  if (!claim.ok) {
    // The user started something by hand in the meantime — keep waiting.
    await backToPending();
    return;
  }

  await prisma.queuedSearch.update({ where: { id: row.id }, data: { jobId: newJobId } });

  try {
    const job = jobManager.createJob({
      id: newJobId,
      countryCode: p.countryCode,
      countryName: p.countryName || '',
      zipCode: p.zipCode || '',
      zipCodes: Array.isArray(p.zipCodes) ? p.zipCodes : [],
      maxPages: null,
      source: p.source,
      productType: p.productType || '',
      customQuery: '',
      rawQuery: p.rawQuery || '',
      userId: user.id,
      userEmail: user.email,
      userName: user.name,
      guestId: null,
      effectiveLimit: null,
    });

    if (queueService.isEnabled()) {
      keepQueuedJobAlive(job.id);
      queueService.enqueueJob(job.id).catch((err) => {
        logger.error(`[queued-search] Failed to enqueue job ${job.id} — running it in-process instead:`, err);
        runScrapeJob(job.id).catch((runErr) => logger.error(`Unhandled error in job ${job.id}:`, runErr));
      });
    } else {
      runScrapeJob(job.id).catch((err) => logger.error(`Unhandled error in job ${job.id}:`, err));
    }

    await prisma.queuedSearch.update({
      where: { id: row.id },
      data: { status: 'started', startedAt: new Date() },
    });
    logger.info(`[queued-search] Started queued search ${row.id} for user ${user.id} as job ${newJobId}.`);
  } catch (err) {
    logger.error(`[queued-search] Failed to start queued search ${row.id}:`, err);
    leadPersistenceService.releaseJobSlot(newJobId, 'Queued search could not be started.').catch(() => {});
    await prisma.queuedSearch
      .update({ where: { id: row.id }, data: { status: 'failed', error: 'Could not start this search.' } })
      .catch(() => {});
  }
}

// A row stuck on 'starting' means the process died mid-start. If its job row
// was already created, treat it as started; otherwise put it back in line.
async function recoverStuckRows() {
  const cutoff = new Date(Date.now() - STARTING_STALE_MS);
  const stuck = await prisma.queuedSearch.findMany({
    where: { status: 'starting', updatedAt: { lt: cutoff } },
  });
  for (const row of stuck) {
    const job = row.jobId ? await prisma.job.findUnique({ where: { id: row.jobId }, select: { id: true } }) : null;
    await prisma.queuedSearch
      .updateMany({
        where: { id: row.id, status: 'starting' },
        data: job ? { status: 'started', startedAt: new Date() } : { status: 'pending', jobId: null },
      })
      .catch(() => {});
  }
}

let ticking = false;
export async function processQueuedSearches() {
  if (ticking) return;
  ticking = true;
  try {
    await recoverStuckRows();

    const pending = await prisma.queuedSearch.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });

    const handledUsers = new Set();
    for (const row of pending) {
      if (handledUsers.has(row.userId)) continue; // one start per user per tick, oldest first
      handledUsers.add(row.userId);

      const gate = await getUserGate(row.userId);
      if (gate.activeJob) continue;
      if (gate.cooldownEndsAt && gate.cooldownEndsAt.getTime() > Date.now()) continue;

      if (jobManager.countActiveJobs() >= config.maxActiveJobs) break; // server is full, try next tick

      await startQueuedRow(row);
    }
  } catch (err) {
    logger.warn(`[queued-search] Scheduler tick failed: ${err.message}`);
  } finally {
    ticking = false;
  }
}

let timer = null;
export function startQueuedSearchScheduler() {
  if (timer) return;
  timer = setInterval(processQueuedSearches, TICK_MS);
  if (typeof timer.unref === 'function') timer.unref();
  logger.info(`[queued-search] Scheduler started (checks every ${TICK_MS / 1000}s, delay ${QUEUE_DELAY_MINUTES} min).`);
}

export default {
  addQueuedSearch,
  removeQueuedSearch,
  listQueuedSearches,
  processQueuedSearches,
  startQueuedSearchScheduler,
  QUEUE_DELAY_MINUTES,
  QUEUE_MAX_PENDING,
};