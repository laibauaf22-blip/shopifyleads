import fs from 'fs/promises';
import v8 from 'v8';
import vm from 'vm';
import logger from '../utils/logger.js';
import jobManager from '../jobs/jobManager.js';
import { trimIdleBrowser } from './browserPool.js';

/**
 * Memory guard — keeps a long scrape from walking the dyno into Heroku's
 * R14/R15 (memory quota exceeded -> process killed -> "Cannot reach backend").
 *
 * It changes NOTHING while memory is healthy: no setting is touched, no scrape
 * is slowed down, no result is altered. It only acts when memory climbs high:
 *
 *   SOFT level (>= 70% of the dyno limit, or Node heap >= 75% of its cap)
 *     - evict long-finished jobs from RAM (their results stay safely in
 *       Redis/disk and are re-read from there on demand, exactly like after a
 *       restart),
 *     - run a garbage collection so freed objects are actually returned.
 *
 *   HARD level (>= 85% of the dyno limit, or Node heap >= 88% of its cap)
 *     - everything above, more aggressively,
 *     - close the shared Chromium if (and only if) it is idle,
 *     - briefly PAUSE picking up the next store (waitForMemoryRoom) until
 *       memory drops back down. Stores already running are never interrupted
 *       and no store is skipped, so accuracy is unaffected — the job simply
 *       takes a short breather instead of crashing the whole dyno.
 *
 * The pause is bounded (see MAX_WAIT_MS / COOLDOWN_MS) so it can never stall a
 * job forever, and it is a no-op whenever memory is below the HARD level.
 *
 * "Memory" here is the container's working set read from cgroup accounting
 * (memory.current minus reclaimable page cache), i.e. the memory that gc /
 * evicting / closing a browser can actually release.
 */

const SAMPLE_INTERVAL_MS = 5000;

const SOFT_RATIO = 0.7;
const HARD_RATIO = 0.85;
const RESUME_RATIO = 0.78; // must fall back under this before a pause ends

const HEAP_SOFT_RATIO = 0.75;
const HEAP_HARD_RATIO = 0.88;

const RELIEVE_MIN_GAP_MS = 15 * 1000;
const EVICT_IDLE_SOFT_MS = 15 * 60 * 1000;
const EVICT_IDLE_HARD_MS = 2 * 60 * 1000;

const MAX_WAIT_MS = 30 * 1000; // longest a single pause may last
const WAIT_POLL_MS = 2000;
const COOLDOWN_MS = 2 * 60 * 1000; // after a pause times out, don't pause again for this long

const MB = 1024 * 1024;

// --- cgroup readers ----------------------------------------------------------
const CG = {
  v2: {
    current: '/sys/fs/cgroup/memory.current',
    max: '/sys/fs/cgroup/memory.max',
    stat: '/sys/fs/cgroup/memory.stat',
  },
  v1: {
    current: '/sys/fs/cgroup/memory/memory.usage_in_bytes',
    max: '/sys/fs/cgroup/memory/memory.limit_in_bytes',
    stat: '/sys/fs/cgroup/memory/memory.stat',
  },
};

let cg; // undefined = not probed, null = unavailable, else the path set
let limitBytes = null;

async function readNumber(file) {
  const raw = (await fs.readFile(file, 'utf8')).trim();
  if (raw === 'max') return null;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) ? n : null;
}

async function probeCgroup() {
  for (const candidate of [CG.v2, CG.v1]) {
    try {
      await fs.access(candidate.current);
      cg = candidate;
      break;
    } catch {
      // try next
    }
  }
  if (!cg) {
    cg = null;
    return;
  }
  try {
    const max = await readNumber(cg.max);
    // Unlimited / absurd values (host RAM) mean "limit not visible here".
    if (max && max < 8 * 1024 * MB) limitBytes = max;
  } catch {
    // fall through to default below
  }
  // On Heroku a standard dyno is 512MB; if the cgroup limit isn't readable use that.
  if (!limitBytes && process.env.DYNO) limitBytes = 512 * MB;
}

async function readWorkingSetBytes() {
  if (cg === undefined) await probeCgroup();
  if (!cg) return null;
  try {
    const current = await readNumber(cg.current);
    if (current === null) return null;
    let inactiveFile = 0;
    try {
      const stat = await fs.readFile(cg.stat, 'utf8');
      const m = stat.match(/^(?:total_)?inactive_file\s+(\d+)/m);
      if (m) inactiveFile = parseInt(m[1], 10);
    } catch {
      // stat unavailable — use current as-is
    }
    return { current, workingSet: Math.max(0, current - inactiveFile) };
  } catch {
    return null;
  }
}

// --- gc ----------------------------------------------------------------------
// Obtain a gc() function WITHOUT needing the --expose-gc start flag (so no
// start script / Procfile change is required).
let gcFn = typeof global.gc === 'function' ? global.gc : null;
if (!gcFn) {
  try {
    v8.setFlagsFromString('--expose-gc');
    gcFn = vm.runInNewContext('gc');
  } catch {
    gcFn = null;
  }
}

function runGc() {
  if (!gcFn) return;
  try {
    gcFn();
  } catch {
    // never let a gc hiccup affect the app
  }
}

// --- sampling ----------------------------------------------------------------
const state = {
  level: 'ok', // 'ok' | 'soft' | 'hard'
  lastRelieveAt: 0,
  cooldownUntil: 0,
  waiters: 0,
};

async function sample() {
  const heap = v8.getHeapStatistics();
  const heapRatio = heap.used_heap_size / heap.heap_size_limit;
  const mem = await readWorkingSetBytes();
  const ratio = mem && limitBytes ? mem.workingSet / limitBytes : null;

  let level = 'ok';
  if ((ratio !== null && ratio >= HARD_RATIO) || heapRatio >= HEAP_HARD_RATIO) level = 'hard';
  else if ((ratio !== null && ratio >= SOFT_RATIO) || heapRatio >= HEAP_SOFT_RATIO) level = 'soft';

  state.level = level;
  return { level, ratio, heapRatio, mem, heap };
}

function describe(s) {
  const p = process.memoryUsage();
  const fmt = (n) => (n / MB).toFixed(0);
  return (
    `level=${s.level} | container working set ${s.mem ? fmt(s.mem.workingSet) : '?'}MB` +
    `${s.mem ? ` (total incl. cache ${fmt(s.mem.current)}MB)` : ''}` +
    `${limitBytes ? ` of ${fmt(limitBytes)}MB` : ''} | node rss ${fmt(p.rss)}MB, ` +
    `heap ${fmt(p.heapUsed)}/${fmt(s.heap.heap_size_limit)}MB, external ${fmt(p.external)}MB, ` +
    `arrayBuffers ${fmt(p.arrayBuffers)}MB`
  );
}

async function relieve(s, { force = false } = {}) {
  const now = Date.now();
  if (!force && now - state.lastRelieveAt < RELIEVE_MIN_GAP_MS) return;
  state.lastRelieveAt = now;

  const hard = s.level === 'hard';
  const before = process.memoryUsage().rss;

  const evicted = jobManager.evictFinishedJobs(hard ? EVICT_IDLE_HARD_MS : EVICT_IDLE_SOFT_MS);
  let browserClosed = false;
  if (hard) {
    try {
      browserClosed = await trimIdleBrowser();
    } catch (err) {
      logger.warn(`[memory guard] Could not trim idle browser: ${err.message}`);
    }
  }
  runGc();

  const after = process.memoryUsage().rss;
  logger.warn(
    `[memory guard] ${describe(s)} -> relieved: evicted ${evicted} finished job(s) from RAM, ` +
      `${browserClosed ? 'closed idle browser, ' : ''}gc run (node rss ${(before / MB).toFixed(0)}MB -> ${(after / MB).toFixed(0)}MB).`
  );
}

let timer = null;

export function startMemoryGuard() {
  if (timer) return;
  timer = setInterval(async () => {
    try {
      const s = await sample();
      if (s.level !== 'ok') await relieve(s);
    } catch (err) {
      logger.debug(`[memory guard] sample failed: ${err.message}`);
    }
  }, SAMPLE_INTERVAL_MS);
  timer.unref();
  logger.info('[memory guard] started (soft 70% / hard 85% of dyno memory, heap guard on).');
}

/**
 * Call right before starting a new store. Returns immediately (no delay at
 * all) unless memory is at the HARD level; in that case it relieves pressure
 * and waits — at most MAX_WAIT_MS — for memory to come back down. Never
 * throws and never skips the store: after the wait it always lets the caller
 * proceed.
 */
export async function waitForMemoryRoom(isCancelled = () => false) {
  // Cheap fast path: the background sampler already says we're fine.
  if (state.level !== 'hard') return;
  if (Date.now() < state.cooldownUntil) return;

  const startedAt = Date.now();
  state.waiters += 1;
  let announced = false;
  try {
    while (Date.now() - startedAt < MAX_WAIT_MS && !isCancelled()) {
      const s = await sample();
      const recovered =
        s.level === 'ok' ||
        (s.level === 'soft' && (s.ratio === null || s.ratio < RESUME_RATIO) && s.heapRatio < HEAP_HARD_RATIO);
      if (recovered) return;

      if (!announced) {
        announced = true;
        logger.warn(`[memory guard] Memory is high — pausing before the next store. ${describe(s)}`);
      }
      await relieve(s);
      await new Promise((resolve) => setTimeout(resolve, WAIT_POLL_MS));
    }
    if (!isCancelled()) {
      // Memory stayed high for the whole window. Stop pausing for a while so a
      // permanently high baseline can never make the job crawl.
      state.cooldownUntil = Date.now() + COOLDOWN_MS;
      logger.warn(
        `[memory guard] Memory still high after ${MAX_WAIT_MS / 1000}s — continuing anyway; ` +
          `pauses are disabled for ${COOLDOWN_MS / 1000}s.`
      );
    }
  } catch (err) {
    logger.debug(`[memory guard] wait aborted: ${err.message}`);
  } finally {
    state.waiters -= 1;
  }
}

export default { startMemoryGuard, waitForMemoryRoom };