import config from '../config.js';
import logger from '../utils/logger.js';
import { isRedisConfigured, getRedisClient, createRedisConnection } from './redisClient.js';

const CANCEL_CHANNEL = 'scrape:cancel';

// Dedicated connections — NOT the shared getRedisClient() used by
// jobManager.js's normal reads/writes. BRPOP below blocks its connection
// for up to scrapeQueuePollSeconds at a time, and Redis pub/sub SUBSCRIBE
// mode blocks its connection for as long as the subscription is open;
// either one sharing the normal client would stall every other Redis call
// (job persistence, guest-limit checks, etc.) for that same duration.
// Lazily created (only worker.js ever actually calls dequeueJobBlocking()/
// subscribeCancel()) so the web dyno never opens these extra connections.
let dequeueConn = null;
let subscribeConn = null;

/**
 * Minimal Redis-list job queue used ONLY for the optional "separate web +
 * worker dyno" setup (config.scrapeQueueMode — see config.js and
 * worker.js). Deliberately simple (LPUSH/BRPOP on one list key) rather
 * than pulling in a full queue library (BullMQ, etc.) — this app already
 * depends on ioredis for job persistence (jobManager.js), so this reuses
 * that exact same connection/dependency instead of adding a new one.
 *
 * enqueueJob() is called by scrapeController.startScrape() INSTEAD of
 * calling runScrapeJob() directly, whenever isEnabled() is true.
 * dequeueJobBlocking() is called in a loop by worker.js.
 *
 * Both are safe no-ops (enqueueJob throws, dequeueJobBlocking resolves
 * null) if Redis isn't configured — callers are expected to check
 * isEnabled() first, exactly like every other optional integration in
 * this codebase (Sheets, Gmail, Browserless, etc.).
 */
export function isEnabled() {
  return config.scrapeQueueMode && isRedisConfigured();
}

export async function enqueueJob(jobId) {
  if (!isEnabled()) {
    throw new Error('queueService.enqueueJob() called but SCRAPE_QUEUE_MODE/REDIS_URL is not configured.');
  }
  const client = getRedisClient();
  await client.lpush(config.scrapeQueueKey, jobId);
  logger.info(`[queue] Enqueued job ${jobId} for the worker dyno.`);
}

// Blocks (via Redis BRPOP) for up to config.scrapeQueuePollSeconds waiting
// for a job id to arrive. Returns the job id, or null on timeout (so the
// caller's loop can wake up periodically to check for shutdown signals
// instead of blocking forever on one BRPOP call).
export async function dequeueJobBlocking() {
  if (!isRedisConfigured()) {
    throw new Error('queueService.dequeueJobBlocking() called but REDIS_URL is not configured.');
  }
  if (!dequeueConn) dequeueConn = createRedisConnection();
  const result = await dequeueConn.brpop(config.scrapeQueueKey, config.scrapeQueuePollSeconds);
  // ioredis returns null on timeout, or [key, value] when a job arrives.
  if (!result) return null;
  const [, jobId] = result;
  return jobId;
}

// Lets the web dyno tell whichever process actually owns a running job
// (normally the worker dyno, once config.scrapeQueueMode is on) that it's
// been cancelled — see jobManager.cancelJob()'s local-only `cancelled`
// flag, which by itself only ever reaches whichever process's local `jobs`
// Map happens to be running the request. Publish is a fire-and-forget,
// at-most-once notification (Redis pub/sub has no persistence/replay) —
// fine here because the cancel handler on the worker side (worker.js) is
// only ever listening while that job could plausibly still be running;
// there's nothing to "miss" once the job has already finished.
export async function publishCancel(jobId) {
  if (!isRedisConfigured()) return;
  try {
    await getRedisClient().publish(CANCEL_CHANNEL, jobId);
  } catch (err) {
    logger.warn(`[queue] Failed to publish cancel for job ${jobId}: ${err.message}`);
  }
}

// worker.js calls this once at startup. `onCancel(jobId)` is invoked for
// EVERY cancel message published, for any job — worker.js's handler is
// expected to just call jobManager.cancelJob(jobId), which is already a
// safe no-op for any job id this particular worker process doesn't
// currently have hydrated/running.
export function subscribeCancel(onCancel) {
  if (!isRedisConfigured()) return;
  if (!subscribeConn) subscribeConn = createRedisConnection();
  subscribeConn.subscribe(CANCEL_CHANNEL).catch((err) => {
    logger.warn(`[queue] Failed to subscribe to cancel channel: ${err.message}`);
  });
  subscribeConn.on('message', (channel, jobId) => {
    if (channel === CANCEL_CHANNEL && jobId) onCancel(jobId);
  });
}

export default { isEnabled, enqueueJob, dequeueJobBlocking, publishCancel, subscribeCancel };