import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';

/**
 * Fixes jobs left stuck on a non-terminal status ('running', 'pending',
 * 'searching', 'scraping') by a worker dyno that died mid-scrape — e.g.
 * a Heroku deploy, dyno restart, or 24h cycling sends SIGTERM to
 * src/worker.js, whose shutdown() calls process.exit(0) immediately
 * instead of waiting for the in-flight job to finish (see worker.js).
 * The job's leads up to that point are already safely saved (see
 * leadPersistenceService.js#bumpJobLeadsFoundLive/saveLeadLive), but
 * nothing ever calls finalizeJobResults()/finalizeJobStatus() for it, so
 * the `jobs` row stays on its DB-default status ('running') forever —
 * which is what made the admin "Recent Searches" table (adminController
 * .js#computeQueries) keep showing "Running" for jobs that had actually
 * stopped hours/days earlier, and made it look like new Serper keys
 * weren't being used much (the job died early, before using its quota).
 *
 * Called once at process startup (see worker.js and index.js) — a fresh
 * process starting up means whatever WAS running before this process
 * existed can no longer still be in progress on this dyno, so anything
 * stale is safe to close out. Uses an age cutoff (not "all running jobs")
 * so it never touches a job another, still-alive worker dyno is
 * legitimately mid-way through right now (relevant if you ever scale the
 * worker to >1 dyno).
 */
const STALE_STATUSES = ['running', 'pending', 'searching', 'scraping'];
// 10 minutes with no heartbeat. Every live job bumps its row's updatedAt every
// 60s (scrapeOrchestrator.runScrapeJob / scrapeController for queued jobs), so
// 10 minutes of silence means whatever was running it is gone.
const STALE_AFTER_MS = 10 * 60 * 1000;
const REAP_INTERVAL_MS = 5 * 60 * 1000;

export async function reconcileStaleJobs() {
  const cutoff = new Date(Date.now() - STALE_AFTER_MS);
  try {
    const result = await prisma.job.updateMany({
      where: {
        status: { in: STALE_STATUSES },
        updatedAt: { lt: cutoff },
      },
      data: {
        status: 'failed',
        error: 'Interrupted by a server restart before the job finished. Leads found before the interruption were saved.',
        completedAt: new Date(),
      },
    });

    if (result.count > 0) {
      logger.warn(
        `[jobReconciliation] Marked ${result.count} stale job(s) as 'failed' ` +
          `(stuck on running/pending/searching/scraping with no heartbeat in the last ${STALE_AFTER_MS / 60000} minutes).`
      );
    }
  } catch (err) {
    logger.error('[jobReconciliation] Failed to reconcile stale jobs:', err);
  }
}

// Runs reconcileStaleJobs() every few minutes for the life of the process —
// not just once at startup. Without this, a job whose worker died was only
// cleaned up if a process happened to restart later, so it could sit on
// "Running" for days (and, before the per-user check, look like the user had
// several searches going at once).
let reaperTimer = null;
export function startStaleJobReaper() {
  if (reaperTimer) return;
  reaperTimer = setInterval(() => {
    reconcileStaleJobs();
  }, REAP_INTERVAL_MS);
  if (typeof reaperTimer.unref === 'function') reaperTimer.unref();
}

export default { reconcileStaleJobs, startStaleJobReaper };