import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import logger from '../utils/logger.js';
import statsService from '../services/statsService.js';
import { buildSearchLabelParts } from '../utils/labelBuilder.js';
import { broadcastProgress, broadcastResult, broadcastStatus } from '../services/socketService.js';
import { closeActivePages } from '../services/browserPool.js';
import { isRedisConfigured, getRedisClient } from '../services/redisClient.js';
import { normalizeDomain } from '../services/dedupe.js';

/**
 * Job store. Jobs live in process memory (fast, no DB needed) but every
 * result is ALSO persisted immediately as it's found, so a crash/restart
 * mid-scrape doesn't lose everything already scraped — export would
 * otherwise fail with "job not found" (or the whole server would look
 * unreachable) the moment the in-memory Map is wiped.
 *
 * Persistence backend, in priority order:
 *  1. Redis (when REDIS_URL is set — the Heroku Redis add-on sets this
 *     automatically once attached). This is the one that actually survives
 *     a Heroku dyno restart: Heroku's local filesystem is EPHEMERAL and is
 *     wiped on every restart (crash, deploy, routine dyno cycling), so
 *     anything written to local disk (option 2 below) is gone by the time
 *     the process comes back up — loadPersistedJob() would find nothing and
 *     still return 404 "Job not found" even though it "persisted" the data
 *     correctly right up until the restart. Redis lives in a separate
 *     process/add-on, so it isn't affected by the web dyno restarting.
 *  2. Local disk (fallback when Redis isn't configured — local dev without
 *     a Redis add-on, or any host where REDIS_URL is simply unset). Kept
 *     as-is from before: fine for local development, and for Vercel it
 *     already only claimed best-effort persistence within a single warm
 *     instance anyway.
 *
 * Every persist call (persistMeta/persistResult) tries Redis first (if
 * configured) and only falls through to disk if that Redis write itself
 * fails (e.g. a transient Redis outage) — never silently drops data when a
 * working backend is available.
 */
const jobs = new Map();
// Was 1 hour — far shorter than real scrape jobs (9-10 hours), so the
// cleanup timer below was deleting jobs (from memory AND disk) while they
// were still actively running, causing "Job not found" on any long job.
// Raised well above the longest realistic job, and the timer is now a
// SLIDING window (reset on every update/result, see scheduleCleanup below)
// instead of a fixed one-shot from job creation — so an active job never
// expires mid-run; only a job that's been genuinely idle/finished for this
// long gets cleaned up.
const JOB_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours of inactivity
const JOB_TTL_SECONDS = Math.floor(JOB_TTL_MS / 1000);
const cleanupTimers = new Map();

const __dirname = path.dirname(fileURLToPath(import.meta.url)); // backend/src/jobs
const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'shopify-leads-jobs')
  : path.join(__dirname, '..', '..', 'data', 'jobs'); // -> backend/data/jobs

try {
  fs.mkdirSync(DATA_DIR, { recursive: true });
} catch (err) {
  logger.warn(`Could not create job persistence directory (${DATA_DIR}): ${err.message}`);
}

function labelSlugFor(job) {
  const parts = buildSearchLabelParts(job);
  const slug = parts.join('-');
  return (slug || 'search').slice(0, 80);
}

function fileNameFor(job, ext) {
  return `${labelSlugFor(job)}--${job.id}.${ext}`;
}

function findFileById(id, ext) {
  try {
    const match = fs
      .readdirSync(DATA_DIR)
      .find((f) => f.endsWith(`--${id}.${ext}`) || f === `${id}.${ext}`);
    return match ? path.join(DATA_DIR, match) : null;
  } catch {
    return null;
  }
}

function metaPathForJob(job) {
  return path.join(DATA_DIR, fileNameFor(job, 'meta.json'));
}

function resultsPathForJob(job) {
  return path.join(DATA_DIR, fileNameFor(job, 'ndjson'));
}

// --- Redis key helpers ---------------------------------------------------
// Simple, flat keyspace: one string key for meta, one LIST key (RPUSH per
// result, same append-only shape as the .ndjson file) for results. Both get
// an EXPIRE of JOB_TTL_SECONDS on every write, refreshed just like the
// in-memory sliding-TTL cleanup timer below — so an abandoned job's Redis
// keys clean themselves up too, instead of growing Redis usage forever.
function redisMetaKey(id) {
  return `job:meta:${id}`;
}

function redisResultsKey(id) {
  return `job:results:${id}`;
}

function persistMetaToDisk(job) {
  try {
    // uniqueDomainsSeen is a live in-memory Set used only for guest-limit
    // bookkeeping (see scrapeOrchestrator.js) — JSON.stringify would
    // silently turn it into "{}", and it's cheap to rebuild from
    // job.results on recovery anyway, so it's excluded from the persisted
    // file the same way `results` already was.
    const { results, uniqueDomainsSeen, ...meta } = job;
    fs.writeFileSync(metaPathForJob(job), JSON.stringify(meta));
  } catch (err) {
    logger.warn(`Failed to persist job meta to disk for ${job.id}: ${err.message}`);
  }
}

// Fire-and-forget from every caller (createJob/updateJob/updateProgress/
// cancelJob don't await this) — same best-effort semantics the old
// fs.writeFileSync version had, just now async because Redis calls are.
// Any failure (Redis OR disk) is logged, never thrown, so a persistence
// hiccup never breaks the in-memory job that's actually driving the scrape.
async function persistMeta(job) {
  const { results, uniqueDomainsSeen, ...meta } = job;
  if (isRedisConfigured()) {
    try {
      await getRedisClient().set(redisMetaKey(job.id), JSON.stringify(meta), 'EX', JOB_TTL_SECONDS);
      return;
    } catch (err) {
      logger.warn(`Failed to persist job meta to Redis for ${job.id} — falling back to disk: ${err.message}`);
      // fall through to disk below so a transient Redis outage doesn't mean
      // this update is lost entirely
    }
  }
  persistMetaToDisk(job);
}

function persistResultToDisk(job, store) {
  try {
    fs.appendFileSync(resultsPathForJob(job), JSON.stringify(store) + '\n');
  } catch (err) {
    logger.warn(`Failed to persist result to disk for job ${job.id}: ${err.message}`);
  }
}

async function persistResult(job, store) {
  if (isRedisConfigured()) {
    try {
      const client = getRedisClient();
      const key = redisResultsKey(job.id);
      await client.rpush(key, JSON.stringify(store));
      await client.expire(key, JOB_TTL_SECONDS);
      return;
    } catch (err) {
      logger.warn(`Failed to persist result to Redis for job ${job.id} — falling back to disk: ${err.message}`);
    }
  }
  persistResultToDisk(job, store);
}

function persistFinalResultsToDisk(job) {
  try {
    const lines = job.results.map((r) => JSON.stringify(r)).join('\n');
    // Overwrite (not append) — this REPLACES whatever raw, pre-dedupe
    // results persistResult() appended one-by-one during scraping.
    fs.writeFileSync(resultsPathForJob(job), job.results.length ? lines + '\n' : '');
  } catch (err) {
    logger.warn(`Failed to persist final results to disk for job ${job.id}: ${err.message}`);
  }
}

// BUG FIX: persistResult() above (called via addResult() during scraping)
// appends EVERY raw store — including exact-domain duplicates found via
// more than one candidate URL or ZIP code — to the Redis list/.ndjson file,
// one at a time, as they're scraped. At job-end, scrapeOrchestrator.js
// dedupes/cleans that list into `authentic` and updates the IN-MEMORY
// job.results — but persistMeta() (called by updateJob()) deliberately
// EXCLUDES `results` from what it persists (results live in the separate
// Redis list / .ndjson file instead). So the deduped final list was never
// actually written anywhere durable: it only ever existed in this
// process's in-memory `jobs` Map.
//
// getFreshJob() — used by exportResults()/getResults()/getProgress() in
// scrapeController.js, and always preferred over the in-memory copy
// whenever Redis is configured (see getFreshJob's doc comment) — therefore
// reconstructed `results` straight from that still-raw, still-duplicate-
// filled Redis list/.ndjson file every time, no matter how clean
// job.results looked in memory. That's why exported .xlsx files (and the
// live results the frontend polls) kept showing a store repeated once per
// product/policy page or per ZIP code that found it, even though
// dedupeStores() ran successfully and reported the right count in the
// server logs.
//
// FIX: after dedupe, REPLACE the persisted results (Redis list / .ndjson
// file) with the final deduped array instead of leaving the raw one in
// place. Call this once, right after computing the final `authentic` list
// in scrapeOrchestrator.js — never during the per-store scraping loop
// itself (that still uses the cheap, incremental addResult()/persistResult()
// path above, unchanged).
export async function persistFinalResults(id, results) {
  const job = jobs.get(id);
  if (!job) return null;
  job.results = results;
  job.updatedAt = Date.now();

  if (isRedisConfigured()) {
    try {
      const client = getRedisClient();
      const key = redisResultsKey(id);
      await client.del(key);
      // Pushed in chunks instead of one giant rpush(key, ...thousands of
      // args): spreading a very large array into a single call builds a
      // huge argument list + one huge Redis command in memory at once.
      // Same final list contents, same order — just bounded memory.
      const RPUSH_CHUNK = 500;
      for (let i = 0; i < results.length; i += RPUSH_CHUNK) {
        await client.rpush(
          key,
          ...results.slice(i, i + RPUSH_CHUNK).map((r) => JSON.stringify(r))
        );
      }
      await client.expire(key, JOB_TTL_SECONDS);
      return job;
    } catch (err) {
      logger.warn(`Failed to persist final results to Redis for job ${id} — falling back to disk: ${err.message}`);
    }
  }
  persistFinalResultsToDisk(job);
  return job;
}

async function cleanupPersisted(id) {
  if (isRedisConfigured()) {
    try {
      await getRedisClient().del(redisMetaKey(id), redisResultsKey(id));
    } catch (err) {
      logger.warn(`Failed to clean up Redis keys for job ${id}: ${err.message}`);
    }
  }
  for (const ext of ['meta.json', 'ndjson']) {
    const p = findFileById(id, ext);
    if (!p) continue;
    try {
      fs.unlinkSync(p);
    } catch {
      // fine if it never existed
    }
  }
}

// Async now (Redis reads are inherently async) — every caller in
// scrapeController.js already runs inside an async route handler and awaits
// this. Tries Redis first (if configured); only reads local disk if Redis
// isn't configured OR the Redis read comes back empty (e.g. this job was
// created before Redis was ever wired up, or Redis was momentarily down when
// it was written and the disk fallback caught it instead).
export async function loadPersistedJob(id) {
  if (isRedisConfigured()) {
    try {
      const client = getRedisClient();
      const metaRaw = await client.get(redisMetaKey(id));
      if (metaRaw) {
        const meta = JSON.parse(metaRaw);
        const resultLines = await client.lrange(redisResultsKey(id), 0, -1);
        const results = resultLines
          .map((line) => {
            try {
              return JSON.parse(line);
            } catch {
              return null;
            }
          })
          .filter(Boolean);
        return { ...meta, results, recoveredFromDisk: true };
      }
    } catch (err) {
      logger.warn(`Failed to load persisted job ${id} from Redis — trying disk: ${err.message}`);
    }
  }
  try {
    const metaFile = findFileById(id, 'meta.json');
    if (!metaFile) return null;
    const meta = JSON.parse(fs.readFileSync(metaFile, 'utf-8'));
    let results = [];
    const resultsFile = findFileById(id, 'ndjson');
    if (resultsFile && fs.existsSync(resultsFile)) {
      results = fs
        .readFileSync(resultsFile, 'utf-8')
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          try {
            return JSON.parse(line);
          } catch {
            return null;
          }
        })
        .filter(Boolean);
    }
    return { ...meta, results, recoveredFromDisk: true };
  } catch (err) {
    logger.warn(`Failed to load persisted job ${id} from disk: ${err.message}`);
    return null;
  }
}

export function createJob({
  countryCode,
  countryName,
  zipCode,
  zipCodes,
  maxPages,
  source,
  productType,
  customQuery,
  rawQuery,
  leadFocus,
  targetLeads,
  countryIso2,
  userId,
  userEmail,
  userName,
  guestId,
  guestKeys,
  effectiveLimit,
  guestPreview,
  guestIp,
  guestUserAgent,
  guestPageUrl,
  id: presetId,
}) {
  // presetId: scrapeController.startScrape() generates the job id up-front so
  // it can claim the user's "one active search" DB slot BEFORE the job is
  // created (see leadPersistenceService.claimJobSlot).
  const id = presetId || uuidv4();
  // zipCodes[] is OPTIONAL and additive: an empty/absent array means "no
  // batch" and every existing single-search code path runs exactly as
  // before, using zipCode (the original Town/ZIP field) alone.
  const cleanZipCodes = Array.isArray(zipCodes) ? zipCodes : [];
  const job = {
    id,
    countryCode,
    countryName: countryName || '',
    zipCode: zipCode || '',
    zipCodes: cleanZipCodes,
    maxPages,
    // BUG FIX: this used to only recognize 'shopify_catalog', collapsing
    // any other value (including the new 'custom_query' from
    // scrapeController.js) back to 'google' — a Custom Query job would
    // have silently run as a normal Shopify search. Now passes through
    // 'custom_query' too; anything else still falls back to 'google',
    // unchanged.
    source: source === 'shopify_catalog' ? 'shopify_catalog' : source === 'custom_query' ? 'custom_query' : 'google',
    productType: productType || '',
    // The user's own free-text search term for a Custom Query job (source:
    // "custom_query") — see searchService.js's buildQuery() and
    // scrapeOrchestrator.js's requireShopify. Empty string (not used) for
    // every other source, same pattern as productType above.
    customQuery: customQuery || '',
    // Full user-edited search query (Google / Custom Query sources only).
    // '' = use the auto-built query. See searchService.buildQuery().
    rawQuery: rawQuery || '',
    // Custom Query lead type ('phone' | 'email' | 'mature') and requested
    // lead count — see services/leadFocusService.js. Both null for every
    // other source / older jobs, which then run exactly as before.
    leadFocus: leadFocus || null,
    targetLeads: typeof targetLeads === 'number' && targetLeads > 0 ? targetLeads : null,
    // Flipped to true once `targetLeads` matching leads were found —
    // scrapeOrchestrator.js stops picking up new candidate URLs after that.
    targetReached: false,
    countryIso2: countryIso2 || '',
    // Who ran this search, if they were logged in (null for guests). Used
    // by sheetsService.js to tag each Google Sheet block with the user's
    // name/email so leads from different accounts are visually separated.
    userId: userId || null,
    userEmail: userEmail || null,
    userName: userName || null,
    // Guest 10-lead limit (see guestLimitService.js). Both null for a
    // logged-in user's job — the scraping loop in scrapeOrchestrator.js
    // only applies the counting/stop logic when guestId is set.
    guestId: guestId || null,
    // Every identity (cookie / device / IP) the free-leads allowance is
    // tracked against — see middleware/guestIdentity.js.
    guestKeys: Array.isArray(guestKeys) ? guestKeys : [],
    effectiveLimit: typeof effectiveLimit === 'number' ? effectiveLimit : null,
    // Flipped to true the moment a guest job hits its effectiveLimit —
    // scrapeOrchestrator.js checks this (alongside the existing
    // `cancelled` flag) to stop picking up new candidate URLs.
    guestLimitReached: false,
    // True for a logged-out visitor's free preview search on an industry page
    // (max 3 sample leads that have BOTH phone and email; no Town/ZIP; no
    // export). See services/guestPreviewService.js.
    guestPreview: !!guestPreview,
    // Who/where the free preview came from (saved to guest_preview_searches for the admin page).
    guestIp: guestIp || null,
    guestUserAgent: guestUserAgent || null,
    guestPageUrl: guestPageUrl || null,
    status: 'pending', // pending | searching | scraping | completed | failed | cancelled
    createdAt: Date.now(),
    updatedAt: Date.now(),
    error: null,
    progress: {
      searchPagesScraped: 0,
      totalSearchPages: maxPages,
      totalUrlsFound: 0,
      storesProcessed: 0,
      totalToProcess: 0,
      currentStoreUrl: null,
      duplicatesRemoved: 0,
      searchProviderFailed: false,
      // --- ZIP batch progress (only populated when zipCodes.length > 0) ---
      totalZipCodes: cleanZipCodes.length,
      completedZipCodes: 0,
      activeZipCodes: [],
      zipProgress: {},
    },
    results: [],
    cancelled: false,
    // In-memory only (never persisted, see persistMeta) — normalized
    // domains this job has already counted toward the guest's allowance,
    // so a store found twice (e.g. via two different candidate URLs) is
    // never double-counted against the same guest within one job. Cross-job
    // / cross-request race safety is handled separately, by the atomic DB
    // update in guestLimitService.incrementGuestUsage.
    uniqueDomainsSeen: new Set(),
  };
  jobs.set(id, job);
  persistMeta(job);
  scheduleCleanup(id);
  statsService.recordSearchStarted(job.source);
  return job;
}

export function getJob(id) {
  return jobs.get(id) || null;
}

// How many jobs in THIS process's local `jobs` Map are currently active
// (i.e. not yet finished) — used by scrapeController.js's startScrape() to
// enforce config.maxActiveJobs (see config.js comment) with an HTTP 429
// before a new job is even created. 'pending'/'searching'/'scraping' are
// the three non-terminal statuses (see the `status` field comment in
// createJob() above); 'completed'/'failed'/'cancelled' are terminal and
// don't count.
// NOTE: this only ever sees jobs owned by THIS process. In the normal
// single-dyno setup that's every job. With config.scrapeQueueMode (separate
// web + worker dynos), the WEB dyno's own `jobs` Map never runs scrapes
// itself, so this cap is enforced on the WORKER dyno's process instead —
// see worker.js, which pops queued job ids and calls runScrapeJob() there.
const ACTIVE_JOB_STATUSES = new Set(['pending', 'searching', 'scraping']);
export function countActiveJobs() {
  let count = 0;
  for (const job of jobs.values()) {
    if (ACTIVE_JOB_STATUSES.has(job.status)) count++;
  }
  return count;
}

// Memory relief: drops long-FINISHED jobs (completed/failed/cancelled and idle
// for at least `minIdleMs`) from this process's in-memory `jobs` Map, along
// with the results array each one holds. Nothing is lost: every result and the
// job meta are already persisted to Redis/disk (see persistMeta/persistResult/
// persistFinalResults), and every read path (getFreshJob, getFreshJobSummary,
// loadPersistedJob, cancel/export) already falls back to that persisted copy
// when the job isn't in memory — the exact situation after a dyno restart.
// Running jobs are never touched. The sliding cleanup timer is left alone, so
// the persisted copy still expires on the normal 24h schedule.
export function evictFinishedJobs(minIdleMs) {
  const now = Date.now();
  let evicted = 0;
  for (const [id, job] of jobs) {
    if (ACTIVE_JOB_STATUSES.has(job.status)) continue;
    if (now - (job.updatedAt || 0) < minIdleMs) continue;
    jobs.delete(id);
    evicted += 1;
  }
  return evicted;
}

// Cross-process-safe read, for the "separate web + worker dyno" setup (see
// config.scrapeQueueMode / worker.js). When the actual scrape runs on a
// DIFFERENT process than the one serving this HTTP request (the worker
// dyno owns and mutates its own local `jobs` Map; the web dyno's local
// Map only ever has the job's INITIAL state from the moment createJob()
// ran there), a plain getJob() on the web dyno would return that stale
// snapshot forever — status stuck on "pending"/"searching" even after the
// worker has actually finished. Redis (persistMeta/persistResult) is the
// only thing both processes actually share, so when it's configured this
// prefers the freshest persisted copy over whatever's sitting in this
// process's local Map, and only falls back to the local Map (then disk)
// if Redis isn't configured or the read fails — i.e. exactly today's
// single-process behavior is preserved whenever there's no second process
// that could have mutated the job out from under this one.
export async function getFreshJob(id) {
  if (isRedisConfigured()) {
    const persisted = await loadPersistedJob(id);
    if (persisted) return persisted;
  }
  return getJob(id) || (await loadPersistedJob(id));
}

// Lightweight sibling of getFreshJob() for callers that only need the job's
// status/progress and HOW MANY results it has — i.e. the frontend's
// /progress poll, which fires every ~2 seconds per open tab for the whole
// life of a job (often hours).
//
// getFreshJob() (via loadPersistedJob) does LRANGE 0 -1 on the results list
// and JSON.parse()s EVERY stored store on every call. getProgress() then
// only used `results.length`. On a job with hundreds/thousands of leads that
// meant re-reading and re-parsing the whole result set every 2 seconds just
// to count it — a constant stream of large short-lived objects on a 512MB
// dyno whose Node heap is capped small, right when the job is also busiest.
//
// This reads only the meta JSON plus LLEN (an O(1) count) from Redis, and
// returns the exact same fields getProgress() already used, plus
// `resultsCount`. Fallback order mirrors getFreshJob() so behaviour is
// unchanged: Redis first (when configured), then this process's in-memory
// job, then the persisted copy on disk.
export async function getFreshJobSummary(id) {
  if (isRedisConfigured()) {
    try {
      const client = getRedisClient();
      const metaRaw = await client.get(redisMetaKey(id));
      if (metaRaw) {
        const meta = JSON.parse(metaRaw);
        const resultsCount = await client.llen(redisResultsKey(id));
        return { ...meta, resultsCount, recoveredFromDisk: true };
      }
    } catch (err) {
      logger.warn(`Failed to read job summary ${id} from Redis — falling back: ${err.message}`);
    }
  }
  const live = getJob(id);
  if (live) {
    const { results, uniqueDomainsSeen, ...meta } = live;
    return { ...meta, resultsCount: Array.isArray(results) ? results.length : 0 };
  }
  const persisted = await loadPersistedJob(id);
  if (!persisted) return null;
  const { results, ...meta } = persisted;
  return { ...meta, resultsCount: Array.isArray(results) ? results.length : 0 };
}

// Loads a job's persisted state (Redis or disk) into THIS process's local
// `jobs` Map if it isn't already there — used by worker.js right before it
// runs a job it only knows the id of (the job was created by the WEB
// process's createJob() call, which only populated the web process's own
// local Map). Every subsequent jobManager call the scraping loop makes
// (getJob/updateJob/updateProgress/addResult) then works exactly as it
// always has, operating on this process's local Map, with every write
// still persisted to Redis for the web process to read back via
// getFreshJob() above.
export async function hydrateJob(id) {
  if (jobs.has(id)) return jobs.get(id);
  const persisted = await loadPersistedJob(id);
  if (!persisted) return null;
  const { recoveredFromDisk, ...job } = persisted;
  job.uniqueDomainsSeen = new Set(
    (job.results || []).map((r) => (r.websiteUrl ? normalizeDomain(r.websiteUrl) : null)).filter(Boolean)
  );
  jobs.set(id, job);
  scheduleCleanup(id);
  return job;
}

export function updateJob(id, patch) {
  const job = jobs.get(id);
  if (!job) return null;
  Object.assign(job, patch, { updatedAt: Date.now() });
  persistMeta(job);
  scheduleCleanup(id); // push back the sliding TTL — job is still active
  // Live push (no-op if socket.io isn't running, e.g. on Vercel) — the
  // 2-second polling in the frontend keeps working regardless either way.
  broadcastStatus(id, job);
  return job;
}

export function updateProgress(id, progressPatch) {
  const job = jobs.get(id);
  if (!job) return null;
  Object.assign(job.progress, progressPatch);
  job.updatedAt = Date.now();
  scheduleCleanup(id); // push back the sliding TTL — job is still active
  // Was missing before: only updateJob() (status changes) persisted meta to
  // disk, so a crash/restart mid-scrape recovered the job (via
  // loadPersistedJob) with its progress numbers frozen at whatever they were
  // the last time status changed — not the actual up-to-date counts. Every
  // scraped result was still safe either way (addResult() below always
  // writes it to the .ndjson file immediately), but the recovered progress
  // bar itself could look stale. Persisting here too keeps both in sync.
  persistMeta(job);
  broadcastProgress(id, job);
  return job;
}

export function addResult(id, store) {
  const job = jobs.get(id);
  if (!job) return null;
  job.results.push(store);
  job.updatedAt = Date.now();
  scheduleCleanup(id); // push back the sliding TTL — job is still active
  persistResult(job, store);
  statsService.recordLeadFound(job.source);
  broadcastResult(id, job, store);
  return job;
}

export function cancelJob(id) {
  const job = jobs.get(id);
  if (!job) return null;
  job.cancelled = true;
  job.status = 'cancelled';
  persistMeta(job);
  broadcastStatus(id, job);
  // Force-close any Puppeteer pages that are mid-navigation right now,
  // instead of letting each one run out its own navigation timeout. This
  // is what actually frees up the backend quickly after Cancel — the
  // `cancelled` flag alone only stops NEW stores from starting; it doesn't
  // touch stores already in flight.
  closeActivePages().catch((err) => {
    logger.warn(`Failed to force-close active Puppeteer pages on cancel for job ${id}: ${err.message}`);
  });
  return job;
}

// Used when a cancel request comes in for a job that's no longer in the
// live in-memory Map (backend restarted mid-scrape — see cancelScrape in
// scrapeController.js). The job's actual scraping loop is already gone, so
// there's nothing to stop in-process; this just rewrites the persisted
// status to "cancelled" so it stops looking like an active job (status
// "scraping") to anything that reads it back via loadPersistedJob —
// otherwise the frontend keeps polling a job that will never move again.
//
// Routed through persistMeta() (not a direct fs write) so this actually
// updates whichever backend loadPersistedJob() will read from next — Redis
// when configured, disk otherwise. Writing straight to disk here (the old
// behavior) would have been silently ignored for a Redis-backed job, since
// loadPersistedJob() returns the Redis copy whenever one exists and never
// even glances at disk in that case.
export async function markPersistedJobCancelled(id, persistedJob) {
  const job = { ...persistedJob, status: 'cancelled', cancelled: true, updatedAt: Date.now() };
  await persistMeta(job);
  return job;
}

function scheduleCleanup(id) {
  // Sliding TTL: cancel any previous timer for this job and start a fresh
  // one. Called on creation AND on every updateJob/updateProgress/addResult
  // (see below), so as long as a job keeps producing activity, its cleanup
  // keeps getting pushed back and it never expires mid-scrape. Only a job
  // that's gone quiet (finished, crashed with no recovery, or abandoned)
  // for a full JOB_TTL_MS actually gets purged.
  const existing = cleanupTimers.get(id);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    jobs.delete(id);
    cleanupTimers.delete(id);
    cleanupPersisted(id).catch((err) => {
      logger.warn(`Failed to clean up persisted data for job ${id}: ${err.message}`);
    });
  }, JOB_TTL_MS);
  timer.unref();
  cleanupTimers.set(id, timer);
}

export default {
  createJob,
  getJob,
  countActiveJobs,
  getFreshJob,
  getFreshJobSummary,
  evictFinishedJobs,
  hydrateJob,
  updateJob,
  updateProgress,
  addResult,
  persistFinalResults,
  cancelJob,
  loadPersistedJob,
  markPersistedJobCancelled,
};