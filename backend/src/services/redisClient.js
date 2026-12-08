import Redis from 'ioredis';
import config from '../config.js';
import logger from '../utils/logger.js';

/**
 * Lazily creates ONE shared ioredis connection for the whole process.
 *
 * Completely inert if REDIS_URL isn't set — isRedisConfigured() returns
 * false and getRedisClient() returns null, and every caller (currently just
 * jobs/jobManager.js) is expected to check that and fall back to its own
 * non-Redis behavior instead. Same optional-integration pattern already
 * used elsewhere in this codebase for Google Sheets / Gmail / Browserless.
 *
 * On Heroku, adding the Heroku Redis add-on sets REDIS_URL automatically —
 * no other config needed for jobManager.js to start using it.
 */
let client = null;

export function isRedisConfigured() {
  return !!config.redisUrl;
}

export function getRedisClient() {
  if (!config.redisUrl) return null;
  if (!client) {
    // Heroku Redis (and most managed Redis add-ons) hand out a "rediss://"
    // URL (TLS) secured with a self-signed certificate — ioredis's default
    // TLS verification rejects that, so `rejectUnauthorized: false` is
    // required specifically for rediss:// URLs. A plain "redis://" URL (no
    // TLS — e.g. local Docker Redis for dev) needs no tls option at all.
    const useTls = config.redisUrl.startsWith('rediss://');
    client = new Redis(config.redisUrl, {
      ...(useTls ? { tls: { rejectUnauthorized: false } } : {}),
      // Bounded retry instead of ioredis's default of queueing commands
      // forever against a dead connection — a Redis outage should degrade
      // (jobManager logs a warning per failed write and the in-memory job
      // still works for the lifetime of this dyno) rather than hang requests.
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => Math.min(times * 200, 2000),
    });
    client.on('error', (err) => {
      logger.warn(`Redis connection error: ${err.message}`);
    });
    client.on('connect', () => {
      logger.info('Connected to Redis (job persistence).');
    });
  }
  return client;
}

// Creates a NEW, independent connection to the same Redis instance,
// instead of reusing the single shared client above. Needed anywhere a
// command BLOCKS the connection for an extended time (BRPOP in
// queueService.js's dequeueJobBlocking, or entering Redis pub/sub
// SUBSCRIBE mode) — ioredis can't run other commands (jobManager's
// persistMeta/persistResult writes, other BRPOP/queue calls, etc.) on a
// connection that's sitting in one of those blocking states, so each needs
// its own dedicated connection rather than borrowing the shared one.
// Returns null if Redis isn't configured, same convention as
// getRedisClient().
export function createRedisConnection() {
  if (!config.redisUrl) return null;
  const useTls = config.redisUrl.startsWith('rediss://');
  const conn = new Redis(config.redisUrl, {
    ...(useTls ? { tls: { rejectUnauthorized: false } } : {}),
    maxRetriesPerRequest: null, // blocking commands (BRPOP) must be allowed to wait indefinitely
    retryStrategy: (times) => Math.min(times * 200, 2000),
  });
  conn.on('error', (err) => {
    logger.warn(`Redis connection error (dedicated connection): ${err.message}`);
  });
  return conn;
}

export default { isRedisConfigured, getRedisClient, createRedisConnection };