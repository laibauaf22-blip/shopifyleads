// ENRICHMENT QUEUE (Phase 5)
//
// Runs the whole enrichment pipeline for a Mature lead in the BACKGROUND,
// so scraping is never slowed down:
//
//   saveLeadLive()  ->  queueLeadForEnrichment()  ->  "pending" row in DB
//        runner (this file)  ->  Phase 2 site signals
//                            ->  Phase 3 Gemini research
//                            ->  Phase 4 verifier
//                            ->  saveEnrichmentResult()  ->  socket 'lead:enriched'
//
// How the queue works
//  - The "pending" rows in lead_enrichments ARE the queue. Nothing is lost if
//    the dyno restarts, and the web dyno and the worker dyno can both run a
//    runner: claimEnrichment() is atomic, so one lead is never done twice.
//  - p-limit keeps at most ENRICHMENT_CONCURRENCY leads running at once.
//  - A poller (every ENRICHMENT_POLL_MS, default 20s) picks up pending rows
//    and failed rows that still have retries left (also after a restart).
//  - Same domain = same answer: a domain enriched in the last 30 days is
//    copied (no Gemini / search credits), and two leads of one domain never
//    run at the same time.
//  - Redis (when REDIS_URL is set) carries 'lead:enriched' events from the
//    worker dyno to the web dyno, because only the web dyno has socket.io.
//
// Everything here is OFF-safe: with AI enrichment off, or on Vercel
// (serverless), nothing runs and the scraper behaves exactly as before.

import pLimit from 'p-limit';
import config, { isAiEnrichmentEnabled } from '../../config.js';
import logger from '../../utils/logger.js';
import { normalizeDomain } from '../dedupe.js';
import { isMatureRecord } from '../leadFocusService.js';
import { createRedisConnection, getRedisClient, isRedisConfigured } from '../redisClient.js';
import { broadcastLeadEvent, isSocketReady } from '../socketService.js';
import { collectSiteSignals, toEnrichmentFields } from './siteSignals.js';
import { researchLead } from './geminiService.js';
import { verifyEnrichment } from './verifier.js';
import { collectStoreIntel, attachWorkEmail } from './storeIntel.js';
import {
  ensurePendingEnrichment,
  claimEnrichment,
  saveEnrichmentResult,
  markEnrichmentFailed,
  markEnrichmentSkipped,
  resetEnrichment,
  getEnrichmentByLeadId,
  findReusableByDomain,
  countEnrichmentsStartedToday,
  listQueuedLeadIds,
  resetStuckEnrichments,
  getLeadForEnrichment,
} from './enrichmentStore.js';

const EVENT_CHANNEL = 'enrichment:events';
const EVENTS = new Set(['lead:enriching', 'lead:enriched']);

const POLL_MS = Math.min(Math.max(parseInt(process.env.ENRICHMENT_POLL_MS, 10) || 20000, 5000), 300000);
const REUSE_MAX_AGE_DAYS = 30;
const LIMIT_PAUSE_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = config.enrichmentMaxRetries + 1;

const limit = pLimit(config.enrichmentConcurrency);
const queued = new Set(); // lead ids waiting or running in THIS process
const forced = new Set(); // lead ids that must skip the 30-day domain cache
const inFlightDomains = new Map(); // domain -> promise, so one domain runs once
const recentlyEnsured = new Set(); // lead ids whose pending row we already made

let runnerActive = false;
let stopping = false;
let pollTimer = null;
let pausedUntil = 0;
let bridgeConn = null;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Errors that will not fix themselves — retrying only wastes attempts.
function isPermanentAiError(message) {
  return /api key|rejected|no access|not found \(check gemini_model\)/i.test(String(message || ''));
}

function backoffMs(attempt, message) {
  const base = /rate limit|quota|429/i.test(String(message || '')) ? 90000 : 45000;
  return base * Math.max(1, attempt);
}

// Which process may run the queue: ENRICHMENT_RUNNER=web | worker | both (default both).
function roleAllowed(role) {
  const mode = String(process.env.ENRICHMENT_RUNNER || 'both').trim().toLowerCase();
  return mode === 'both' || mode === role;
}

// Sends a lead event to the browsers. This process has socket.io -> emit
// directly. Otherwise (worker dyno) -> publish on Redis for the web dyno.
function emit(event, payload) {
  try {
    if (broadcastLeadEvent(event, payload)) return;
    if (!isRedisConfigured()) return;
    const redis = getRedisClient();
    redis?.publish(EVENT_CHANNEL, JSON.stringify({ event, payload })).catch((err) => {
      logger.debug(`[enrichment] Event publish failed: ${err.message}`);
    });
  } catch (err) {
    logger.debug(`[enrichment] Event emit failed: ${err.message}`);
  }
}

function basePayload(lead) {
  return {
    leadId: lead.id,
    jobId: lead.jobId,
    website: lead.website || null,
    websiteDomain: lead.websiteDomain || normalizeDomain(lead.website || ''),
  };
}

function finishedPayload(lead, status, row, error = null) {
  return {
    ...basePayload(lead),
    status,
    confidence: row?.confidence ?? null,
    ownerName: row?.owner?.name || null,
    error: error ? String(error).slice(0, 200) : null,
    at: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Public: put a lead in the queue
// ---------------------------------------------------------------------------

/**
 * Called by leadPersistenceService for every saved Mature lead. Creates the
 * "pending" row (idempotent) and, if this process runs the queue, starts
 * work. If this process does not (e.g. Vercel), the row simply waits for a
 * process that does.
 * @param {{ id: string, websiteDomain?: string|null }} lead  saved Lead row
 */
export async function queueLeadForEnrichment(lead) {
  if (!lead?.id) return null;
  if (!isAiEnrichmentEnabled()) return null;
  // saveLeadLive() runs many times for one lead — only touch the DB once.
  if (recentlyEnsured.has(lead.id)) return null;
  if (recentlyEnsured.size > 5000) recentlyEnsured.clear();
  recentlyEnsured.add(lead.id);

  const row = await ensurePendingEnrichment(lead);
  if (row?.status === 'pending') enqueueEnrichment(lead.id);
  return row;
}

/** Starts (or schedules) enrichment of one lead in THIS process. */
export function enqueueEnrichment(leadId, { force = false, delayMs = 0 } = {}) {
  if (!leadId || !runnerActive || stopping) return false;
  if (queued.has(leadId)) return false;
  queued.add(leadId);
  if (force) forced.add(leadId);

  const start = () =>
    limit(() => processLead(leadId))
      .catch((err) => logger.warn(`[enrichment] Lead ${leadId} crashed: ${err.message}`))
      .finally(() => {
        queued.delete(leadId);
        forced.delete(leadId);
      });

  if (delayMs > 0) {
    const t = setTimeout(start, delayMs);
    t.unref?.();
  } else {
    start();
  }
  return true;
}

/**
 * "Re-run" button (Phase 7): wipes the lead's attempts and enriches it again,
 * ignoring the 30-day domain cache.
 * @returns {Promise<{ ok: boolean, reason?: string }>}
 */
export async function rerunEnrichment(leadId) {
  if (!isAiEnrichmentEnabled()) return { ok: false, reason: 'AI enrichment is OFF.' };
  const lead = await getLeadForEnrichment(leadId);
  if (!lead) return { ok: false, reason: 'Lead not found.' };
  if (!isMatureRecord(lead)) return { ok: false, reason: 'Only Mature leads (phone + email) are enriched.' };

  const existing = await getEnrichmentByLeadId(leadId);
  if (existing?.status === 'running') return { ok: false, reason: 'Already running.' };

  await ensurePendingEnrichment(lead);
  const reset = await resetEnrichment(leadId);
  if (!reset) return { ok: false, reason: 'Could not reset this lead.' };
  recentlyEnsured.add(leadId);
  enqueueEnrichment(leadId, { force: true }); // if this process has no runner, another one polls it up
  return { ok: true };
}

// ---------------------------------------------------------------------------
// The pipeline for one lead
// ---------------------------------------------------------------------------

async function dailyLimitReached() {
  const used = await countEnrichmentsStartedToday();
  if (used < config.enrichmentDailyLimit) return false;
  if (Date.now() >= pausedUntil) {
    logger.warn(`[enrichment] Daily limit reached (${used}/${config.enrichmentDailyLimit}) — pausing; leads stay "pending".`);
  }
  pausedUntil = Date.now() + LIMIT_PAUSE_MS;
  return true;
}

// Copies a recent result for the same domain (no Gemini / search credits).
async function applyReusedResult(leadId, cached) {
  const prevSources = Array.isArray(cached.sources) ? { urls: cached.sources } : cached.sources || {};
  const fields = {
    address: cached.address,
    companySocials: cached.companySocials,
    owner: cached.owner,
    employees: cached.employees,
    siteAudit: cached.siteAudit,
    drawbacks: cached.drawbacks,
    improvements: cached.improvements,
    techStack: cached.techStack,
    catalog: cached.catalog,
    traffic: cached.traffic,
    contacts: cached.contacts,
    sources: { ...prevSources, reusedFromLeadId: cached.leadId, reusedAt: new Date().toISOString() },
    confidence: cached.confidence,
    aiModel: cached.aiModel,
    tokensUsed: 0,
  };
  return saveEnrichmentResult(leadId, fields, cached.status === 'done' ? 'done' : 'partial');
}

async function processLead(leadId) {
  if (stopping || !isAiEnrichmentEnabled()) return; // row stays "pending"
  if (Date.now() < pausedUntil || (await dailyLimitReached())) return;

  const lead = await getLeadForEnrichment(leadId);
  if (!lead) return;
  if (!isMatureRecord(lead) || !lead.website) {
    // Same rule as "Mature lead" everywhere else: phone AND email.
    await markEnrichmentSkipped(leadId, 'Not a Mature lead (needs phone and email).');
    emit('lead:enriched', finishedPayload(lead, 'skipped', null, 'Not a Mature lead'));
    return;
  }

  const domain = lead.websiteDomain || normalizeDomain(lead.website);

  // One domain at a time: a second lead of the same store waits for the
  // first, then finds its result in the cache instead of paying again.
  while (domain && inFlightDomains.has(domain)) {
    await inFlightDomains.get(domain).catch(() => null);
  }
  let release = () => {};
  if (domain) {
    inFlightDomains.set(domain, new Promise((resolve) => (release = resolve)));
  }

  let attempt = 1;
  try {
    if (!(await claimEnrichment(leadId, { maxAttempts: MAX_ATTEMPTS }))) return; // someone else has it / no attempts left
    attempt = (await getEnrichmentByLeadId(leadId))?.attempts || 1;
    emit('lead:enriching', { ...basePayload(lead), status: 'running', attempt });

    // 1) Same domain enriched recently -> reuse (skipped on "Re-run").
    if (!forced.has(leadId)) {
      const cached = await findReusableByDomain(domain, { maxAgeDays: REUSE_MAX_AGE_DAYS });
      if (cached && cached.leadId !== leadId) {
        const row = await applyReusedResult(leadId, cached);
        logger.info(`[enrichment] ${domain}: reused result from lead ${cached.leadId}.`);
        emit('lead:enriched', finishedPayload(lead, row?.status || cached.status, row));
        return;
      }
    }

    const timeoutMs = config.enrichmentTimeoutMs;
    const leadInfo = {
      storeName: lead.storeName,
      website: lead.website,
      websiteDomain: domain,
      phone: lead.phone,
      email: lead.email,
    };

    // 2) Phase 2 — library signals (free). A failure here only means "no
    //    site data"; Gemini + verifier can still work with the rest.
    const signals = await withTimeout(
      collectSiteSignals(lead.website, { countryCode: lead.job?.countryCode?.toUpperCase() || undefined }),
      timeoutMs,
      'Site scan'
    ).catch((err) => ({ ok: false, error: err.message }));
    if (signals.ok) {
      // Save early so the UI can already show address / audit while Gemini works.
      await saveEnrichmentResult(leadId, toEnrichmentFields(signals), 'running');
    }

    // 3) Phase 3 — Gemini + Google Search.
    //    Phase 9 runs next to it: catalog, traffic/revenue and decision
    //    makers (each part optional and fail-safe).
    const [research, intel] = await Promise.all([
      withTimeout(researchLead({ lead: leadInfo, signals }), timeoutMs, 'AI research').catch((err) => ({
        ok: false,
        error: err.message,
      })),
      withTimeout(collectStoreIntel({ lead: leadInfo, signals }), timeoutMs, 'Store intel').catch((err) => {
        logger.warn(`[enrichment] ${domain}: store intel skipped: ${err.message}`);
        return { fields: {} };
      }),
    ]);

    // 4) Phase 4 — verification (drops anything without a real source).
    const verified = await withTimeout(
      verifyEnrichment({ lead: leadInfo, signals, research }),
      timeoutMs,
      'Verification'
    );
    if (verified.status === 'failed') {
      throw new Error(verified.report?.error || 'Verification failed');
    }

    // Phase 9: add tech stack / catalog / traffic / decision makers, and a
    // verified work email on the owner when the same person was found.
    if (intel?.fields && Object.keys(intel.fields).length) {
      verified.fields = {
        ...verified.fields,
        ...intel.fields,
        owner: attachWorkEmail(verified.fields.owner, intel.fields.contacts?.people),
      };
    }

    // Gemini failed for a reason that may pass (rate limit, network) and a
    // retry is left: keep the library data we have, then retry later.
    const aiError = research && !research.ok && !research.skipped ? research.error : null;
    if (aiError && !isPermanentAiError(aiError) && attempt < MAX_ATTEMPTS) {
      await saveEnrichmentResult(leadId, verified.fields, 'running');
      throw new Error(`AI step failed: ${aiError}`);
    }

    const row = await saveEnrichmentResult(leadId, verified.fields, verified.status);
    logger.info(
      `[enrichment] ${domain}: ${verified.status}, confidence ${verified.confidence ?? '-'} (attempt ${attempt}).`
    );
    emit('lead:enriched', finishedPayload(lead, row?.status || verified.status, row));
  } catch (err) {
    await markEnrichmentFailed(leadId, err);
    const willRetry = attempt < MAX_ATTEMPTS && !isPermanentAiError(err.message);
    logger.warn(
      `[enrichment] ${domain || leadId} failed (attempt ${attempt}/${MAX_ATTEMPTS})${willRetry ? ', will retry' : ''}: ${err.message}`
    );
    if (willRetry) {
      // Runs after this task has finished, so enqueueEnrichment() accepts it again.
      const t = setTimeout(() => enqueueEnrichment(leadId), backoffMs(attempt, err.message));
      t.unref?.();
      emit('lead:enriching', { ...basePayload(lead), status: 'retrying', attempt, error: String(err.message).slice(0, 200) });
    } else {
      emit('lead:enriched', finishedPayload(lead, 'failed', null, err.message));
    }
  } finally {
    release();
    if (domain) inFlightDomains.delete(domain);
  }
}

// ---------------------------------------------------------------------------
// Runner (start / stop) and the poller
// ---------------------------------------------------------------------------

async function pollOnce() {
  if (!runnerActive || stopping || !isAiEnrichmentEnabled()) return;
  if (Date.now() < pausedUntil) return;
  // Enough already waiting in this process — don't pile more on.
  if (limit.activeCount + limit.pendingCount >= config.enrichmentConcurrency * 5) return;

  const ids = await listQueuedLeadIds({ limit: 25, maxAttempts: MAX_ATTEMPTS });
  for (const id of ids) enqueueEnrichment(id);
}

/**
 * Starts the background runner in this process. Call once at startup.
 * @param {{ role?: 'web'|'worker' }} opts  which process this is (see ENRICHMENT_RUNNER)
 */
export function startEnrichmentRunner({ role = 'web' } = {}) {
  if (runnerActive) return;
  if (process.env.VERCEL) return; // serverless: no always-on process
  if (!isAiEnrichmentEnabled()) {
    logger.info('[enrichment] Queue not started (AI enrichment is OFF).');
    return;
  }
  if (!roleAllowed(role)) {
    logger.info(`[enrichment] Queue not started in the ${role} process (ENRICHMENT_RUNNER=${process.env.ENRICHMENT_RUNNER}).`);
    return;
  }
  runnerActive = true;
  stopping = false;
  logger.info(
    `[enrichment] Queue started in the ${role} process — concurrency ${config.enrichmentConcurrency}, ` +
      `${MAX_ATTEMPTS} attempt(s) per lead, daily limit ${config.enrichmentDailyLimit}, poll every ${POLL_MS / 1000}s.`
  );

  // Anything left "running" by a crash goes back to the queue, then start.
  resetStuckEnrichments()
    .catch(() => null)
    .finally(() => pollOnce().catch(() => null));
  pollTimer = setInterval(() => pollOnce().catch(() => null), POLL_MS);
  pollTimer.unref?.();
}

export function stopEnrichmentRunner() {
  stopping = true;
  runnerActive = false;
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
  if (bridgeConn) {
    bridgeConn.disconnect();
    bridgeConn = null;
  }
}

/**
 * Web dyno only: listens on Redis for events published by the worker dyno
 * and pushes them to the browsers over socket.io. Needs socket.io to be
 * initialised first (call after initSocket()).
 */
export function startEnrichmentEventBridge() {
  if (bridgeConn || !isSocketReady() || !isRedisConfigured()) return;
  bridgeConn = createRedisConnection();
  if (!bridgeConn) return;
  bridgeConn.subscribe(EVENT_CHANNEL).catch((err) => {
    logger.warn(`[enrichment] Event bridge subscribe failed: ${err.message}`);
  });
  bridgeConn.on('message', (channel, message) => {
    try {
      const { event, payload } = JSON.parse(message);
      if (EVENTS.has(event)) broadcastLeadEvent(event, payload);
    } catch {
      /* ignore malformed message */
    }
  });
  logger.info('[enrichment] Event bridge on (worker events -> browsers).');
}

/** For an admin/debug endpoint later. */
export function getEnrichmentQueueStatus() {
  return {
    running: runnerActive,
    active: limit.activeCount,
    waiting: limit.pendingCount,
    pausedForDailyLimit: Date.now() < pausedUntil,
  };
}

export default {
  queueLeadForEnrichment,
  enqueueEnrichment,
  rerunEnrichment,
  startEnrichmentRunner,
  stopEnrichmentRunner,
  startEnrichmentEventBridge,
  getEnrichmentQueueStatus,
};