import config from './config.js';
import logger from './utils/logger.js';
import jobManager from './jobs/jobManager.js';
import { runScrapeJob } from './services/scrapeOrchestrator.js';
import { closeBrowser } from './services/browserPool.js';
import queueService from './services/queueService.js';
import { isRedisConfigured } from './services/redisClient.js';
import { reconcileStaleJobs, startStaleJobReaper } from './services/jobReconciliationService.js';
import { startMemoryGuard } from './services/memoryGuard.js';
import { logAiStatus } from './services/ai/aiClient.js';
import { startEnrichmentRunner, stopEnrichmentRunner } from './services/enrichment/enrichmentQueue.js';

/**
 * Separate "worker" dyno (see Procfile: `worker: node src/worker.js`).
 *
 * This is the fix for point 10 of the readout: previously the ONE Express
 * process (src/index.js) both served web/API/socket.io traffic AND ran
 * every Puppeteer scrape job in the same event loop, on the same dyno —
 * meaning normal HTTP traffic and Chromium's memory footprint competed for
 * the same 512MB Heroku quota, the single biggest R14/R15 risk factor.
 *
 * This file is a completely separate Node process with no Express server,
 * no app.listen(), no socket.io server of its own — it does exactly one
 * thing in a loop: block on the Redis queue (queueService.js) for a job
 * id, hydrate that job into ITS OWN local jobManager state (the job was
 * created by the web dyno's process, which only knows about it in ITS own
 * memory — see jobManager.hydrateJob), then run it with the existing,
 * unmodified runScrapeJob(). Every progress/result/status update the job
 * produces is still persisted to Redis exactly as before (jobManager.js
 * doesn't need to know or care which process is running it) — the web
 * dyno's HTTP handlers (scrapeController.js) read that back via
 * jobManager.getFreshJob() so the frontend's polling/GET requests keep
 * working no matter which dyno actually ran the job. socket.io live-push
 * has no server to broadcast through on THIS process, so clients simply
 * fall back to the existing 2-second HTTP polling for worker-run jobs —
 * the exact same fallback path this app already relies on for Vercel
 * deployments (see socketService.js).
 *
 * Only meaningful when config.scrapeQueueMode is on AND Redis is
 * configured (queueService.isEnabled()) — if you start this process
 * without that, it logs a clear error and exits instead of silently idling
 * forever.
 */

process.on('unhandledRejection', (reason) => {
  logger.error('[worker] Unhandled promise rejection (worker kept running):', reason);
});
process.on('uncaughtException', (err) => {
  logger.error('[worker] Uncaught exception (worker kept running):', err);
});

let shuttingDown = false;

async function processOneJob(jobId) {
  logger.info(`[worker] Picked up job ${jobId} from the queue.`);
  const hydrated = await jobManager.hydrateJob(jobId);
  if (!hydrated) {
    logger.warn(`[worker] Job ${jobId} was dequeued but has no persisted state (expired or never created?) — skipping.`);
    return;
  }
  try {
    await runScrapeJob(jobId);
  } catch (err) {
    // runScrapeJob already catches its own errors and marks the job
    // 'failed' internally — this is just a last-resort safety net so one
    // bad job can never crash the whole worker loop.
    logger.error(`[worker] Unhandled error running job ${jobId}: ${err.message}`);
  }
}

async function mainLoop() {
  logger.info('Scrape worker started. Waiting for jobs on the queue...');
  while (!shuttingDown) {
    let jobId;
    try {
      jobId = await queueService.dequeueJobBlocking();
    } catch (err) {
      logger.warn(`[worker] Queue read failed, retrying shortly: ${err.message}`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
      continue;
    }
    if (!jobId) continue; // BRPOP timeout — loop again (also our chance to notice shuttingDown)
    await processOneJob(jobId);
  }
  logger.info('[worker] Shutdown requested — no longer accepting new jobs.');
}

async function shutdown(signal) {
  logger.info(`[worker] ${signal} received. Finishing in-flight work and shutting down...`);
  shuttingDown = true;
  stopEnrichmentRunner();
  await closeBrowser();
  process.exit(0);
}

if (!queueService.isEnabled()) {
  logger.error(
    'src/worker.js was started but SCRAPE_QUEUE_MODE is not "true" and/or REDIS_URL is not set — ' +
      'the worker has no queue to read from. Set both SCRAPE_QUEUE_MODE=true and REDIS_URL (or REDISCLOUD_URL) ' +
      'in this dyno\'s config vars, and also set SCRAPE_QUEUE_MODE=true on the web dyno so it enqueues instead ' +
      'of running jobs itself.'
  );
  process.exit(1);
} else {
  if (!isRedisConfigured()) {
    // Should be unreachable given isEnabled()'s check, but keep the error
    // message specific rather than falling through to a confusing crash.
    logger.error('REDIS_URL is not configured — the worker cannot read the job queue.');
    process.exit(1);
  }
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // Listen for cancel requests forwarded from the web dyno (see
  // scrapeController.cancelScrape -> queueService.publishCancel). Without
  // this, a Cancel click on the web dyno would only ever flip the
  // `cancelled` flag on the WEB process's own (idle) local copy of the
  // job — the worker actually running the scrape would never find out and
  // would keep going until it finished naturally.
  // Keeps memory below the dyno quota on long jobs (see memoryGuard.js).
  startMemoryGuard();

  queueService.subscribeCancel((jobId) => {
    logger.info(`[worker] Received cancel signal for job ${jobId}.`);
    jobManager.cancelJob(jobId);
  });

  // Close out any job this (or a previous) dyno left stuck on 'running' /
  // 'pending' / 'searching' / 'scraping' when it was killed mid-scrape —
  // see jobReconciliationService.js for why this happens on every deploy
  // / dyno restart and why it's what made the admin dashboard keep
  // showing old jobs as "Running" forever.
  reconcileStaleJobs().finally(() => {
    startStaleJobReaper();

    // AI lead enrichment (Phase 5): the worker dyno also enriches Mature
    // leads in the background (p-limit concurrency, retries, 30-day domain
    // cache). This process has no socket.io server, so 'lead:enriched'
    // events are published through Redis and the web dyno forwards them to
    // the browsers (see startEnrichmentEventBridge in index.js). Does
    // nothing when AI enrichment is OFF.
    logAiStatus();
    startEnrichmentRunner({ role: 'worker' });

    mainLoop();
  });
}