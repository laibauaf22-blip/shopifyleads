import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import config from '../config.js';
import logger from '../utils/logger.js';
import { isRedisConfigured, getRedisClient } from './redisClient.js';

/**
 * Rotates across multiple Serper.dev API keys (config.serperApiKeys — any
 * number of keys: 1, 3, 7, 10, however many are configured in
 * SERPER_API_KEYS, all treated identically).
 *
 * Each key has a known credit allotment (config.serperKeyCreditLimit —
 * defaults to 2500, Serper's free-trial size). Two independent triggers
 * move the "active" key forward to the next one in the list:
 *
 *  1. PROACTIVE — usage recorded against the active key crosses
 *     config.serperKeySwitchThreshold (default 95%) of its allotment.
 *     Counted ourselves, locally: Serper doesn't expose a public
 *     "remaining credits" endpoint we can poll before every request, so
 *     the only reliable number available is "how many successful calls
 *     have WE made against this key" — tracked here and persisted so it
 *     survives a dyno restart.
 *  2. REACTIVE (safety net) — Serper rejects a request for the active key
 *     with an auth/quota-style error (401/402/403/429), e.g. because the
 *     real remaining balance was already lower than our local count
 *     assumed. That key is immediately marked exhausted and the caller
 *     retries the SAME request against the next key — no search page is
 *     ever lost to this.
 *
 * Once every configured key is exhausted, getActiveKey() resolves to null
 * and searchService.js stops calling Serper for the rest of that search,
 * falling through to Google CSE / Bing exactly as it already does when no
 * Serper key is configured at all.
 *
 * State (usage count per key + which key is currently active) is
 * persisted the same way jobManager.js persists jobs: Redis first (the
 * only thing that survives a Heroku dyno restart), local JSON file
 * otherwise (fine for local dev).
 *
 * IMPORTANT — usage is tracked PER KEY VALUE, not per list position:
 * An earlier version of this file kept usage in `state.usage[index]`,
 * keyed by a key's POSITION in SERPER_API_KEYS. That meant replacing an
 * exhausted key's VALUE with a brand-new key (sitting at the same
 * position in the list) did NOT reset anything — the new key silently
 * inherited the old key's leftover usage count from Redis and was
 * immediately treated as exhausted too, until someone manually ran
 * scripts/resetSerperKeyUsage.js.
 *
 * To fix that permanently, usage is now keyed by a short fingerprint
 * derived from the key's own value (see keyId() below) instead of its
 * index. Swapping in a new key value means a brand-new fingerprint, which
 * has no entry in the persisted state yet — so it starts at 0 usage
 * automatically, the very next time the app reads state (within
 * REFRESH_INTERVAL_MS, or immediately after a restart). No manual reset
 * step required, and re-ordering SERPER_API_KEYS is now also completely
 * safe (usage follows the key, not its slot).
 *
 * An old key's leftover usage entry just sits unused in the persisted
 * JSON once that key is removed from SERPER_API_KEYS — harmless (a few
 * bytes), and it's transparently reused if that exact key value is ever
 * added back later.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url)); // backend/src/services
const STATE_FILE = path.join(__dirname, '..', '..', 'data', 'serperKeyState.json');
const REDIS_KEY = 'serper:key-state';

const KEYS = config.serperApiKeys;
const LIMIT = config.serperKeyCreditLimit;
const THRESHOLD = config.serperKeySwitchThreshold;

// Short, stable, non-reversible identifier for a key's VALUE (not its
// position in the list). Hashing — rather than storing the raw key —
// also means the persisted state file/Redis blob never contains actual
// Serper credentials, just an opaque fingerprint of each one.
function keyId(key) {
  return crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);
}

// Precomputed once per process: list position (used only for round-robin
// order + the admin dashboard's "Key #N" labels) -> stable fingerprint
// (used for every usage read/write). Recomputed automatically on the
// next deploy/restart whenever SERPER_API_KEYS changes.
const KEY_IDS = KEYS.map(keyId);

function defaultState() {
  return { usage: {}, activeIndex: 0 };
}

// How often a long-running dyno re-checks Redis for state it didn't write
// itself. Without this, a process that loaded state once at boot would
// never notice an external change — e.g. someone updating SERPER_API_KEYS
// on another dyno, or running scripts/resetSerperKeyUsage.js directly —
// and would keep treating every key as exhausted until it was restarted.
// 15s keeps that window small without hammering Redis on every single
// Serper page fetch (which happen a few hundred ms apart during an
// active scrape).
const REFRESH_INTERVAL_MS = 15000;

let state = defaultState();
let lastLoadedAt = 0;
let loadingPromise = null;

async function loadState() {
  const isStale = Date.now() - lastLoadedAt > REFRESH_INTERVAL_MS;
  if (!isStale) return state;
  // Multiple concurrent callers (e.g. several zips scraping in parallel)
  // hitting the stale window at once should share one refresh, not each
  // fire their own Redis round-trip.
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    let persisted = null;
    if (isRedisConfigured()) {
      try {
        const client = getRedisClient();
        const raw = await client.get(REDIS_KEY);
        if (raw) persisted = JSON.parse(raw);
      } catch (err) {
        logger.warn(`Could not load Serper key state from Redis (${err.message}) — trying disk.`);
      }
    }
    if (!persisted) {
      try {
        const raw = fs.readFileSync(STATE_FILE, 'utf8');
        persisted = JSON.parse(raw);
      } catch {
        // no persisted state yet — fine, defaultState() (or whatever this
        // process already has in memory) stays as-is
      }
    }
    if (persisted) state = persisted;
    lastLoadedAt = Date.now();
    loadingPromise = null;
    return state;
  })();

  return loadingPromise;
}

async function saveState() {
  // What we just wrote IS the latest state — no need to re-fetch it from
  // Redis again within the refresh window just because the clock ticked.
  lastLoadedAt = Date.now();

  if (isRedisConfigured()) {
    try {
      const client = getRedisClient();
      await client.set(REDIS_KEY, JSON.stringify(state));
      return;
    } catch (err) {
      logger.warn(`Could not save Serper key state to Redis (${err.message}) — falling back to disk.`);
    }
  }
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state));
  } catch (err) {
    logger.warn(`Could not persist Serper key state to disk: ${err.message}`);
  }
}

function usageFor(index) {
  const id = KEY_IDS[index];
  return state.usage[id] || 0;
}

function isExhausted(index) {
  return usageFor(index) >= THRESHOLD * LIMIT;
}

export function hasAnyKey() {
  return KEYS.length > 0;
}

export function keyCount() {
  return KEYS.length;
}

/**
 * Resolves to { key, index, total } for the key that should be used RIGHT
 * NOW, advancing the persisted "active" pointer forward (skipping any
 * already-exhausted key) as needed. Resolves to null once every configured
 * key is exhausted.
 */
export async function getActiveKey() {
  if (KEYS.length === 0) return null;
  await loadState();

  for (let i = 0; i < KEYS.length; i++) {
    const idx = (state.activeIndex + i) % KEYS.length;
    if (!isExhausted(idx)) {
      if (idx !== state.activeIndex) {
        logger.info(
          `Serper: switching to key #${idx + 1}/${KEYS.length} ` +
            `(previous key crossed ${Math.round(THRESHOLD * 100)}% of its ${LIMIT}-credit allotment).`
        );
        state.activeIndex = idx;
        await saveState();
      }
      return { key: KEYS[idx], index: idx, total: KEYS.length };
    }
  }
  return null; // every configured key is exhausted
}

/** Call after a SUCCESSFUL Serper request made against key `index`. */
export async function recordUsage(index) {
  await loadState();
  const id = KEY_IDS[index];
  state.usage[id] = usageFor(index) + 1;
  await saveState();
}

/**
 * Call after a FAILED Serper request that looks like a quota/auth problem
 * (see isQuotaError below) for key `index` — marks it fully used so it's
 * never selected again until a new key value takes its place (or the
 * state is reset).
 */
export async function recordFailure(index) {
  await loadState();
  const id = KEY_IDS[index];
  state.usage[id] = LIMIT;
  await saveState();
}

/**
 * True for the class of errors that mean "this key is done" rather than
 * "transient network blip": 401 (bad/revoked key), 402/403 (no credits or
 * blocked), 429 (rate-limited hard enough to treat as exhausted for the
 * rest of this run).
 *
 * Serper.dev ALSO reports "out of credits" as a plain 400 Bad Request with
 * body { "message": "Not enough credits", "statusCode": 400 } — confirmed
 * directly against the live API (see chat history: a fully-exhausted key
 * returned exactly this response). A generic 400 is normally a "your
 * request was malformed" error and must NOT be treated as quota-exhausted
 * (that would incorrectly retire a key over an unrelated bad-request bug),
 * so this only matches a 400 whose body explicitly mentions credits/quota —
 * everything else that returns 400 still falls through to the caller's
 * normal error handling, unchanged.
 */
export function isQuotaError(err) {
  const status = err?.response?.status;
  if (status === 401 || status === 402 || status === 403 || status === 429) return true;
  if (status === 400) {
    const msg = String(err?.response?.data?.message || '').toLowerCase();
    if (msg.includes('credit') || msg.includes('quota')) return true;
  }
  return false;
}

/**
 * Snapshot of every configured key's usage, for the admin dashboard's
 * "Serper Credits Left" card (see controllers/adminController.js). Loads
 * the persisted state first (same source of truth getActiveKey() uses) so
 * this reflects usage across dyno restarts, not just this process's
 * in-memory count. `index` here is only a display label (list position at
 * the time this snapshot was built) — the underlying usage lookup is
 * always by the key's own fingerprint, so a key freshly swapped into any
 * position correctly shows 0 used / 100% remaining right away.
 */
export async function getUsageSnapshot() {
  await loadState();
  return KEYS.map((_, i) => ({
    index: i,
    used: usageFor(i),
    limit: LIMIT,
    remaining: Math.max(LIMIT - usageFor(i), 0),
    percentUsed: Math.round((usageFor(i) / LIMIT) * 100),
  }));
}

export default {
  hasAnyKey,
  keyCount,
  getActiveKey,
  recordUsage,
  recordFailure,
  isQuotaError,
  getUsageSnapshot,
};