import { fork } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import config from '../config.js';
import logger from '../utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workerPath = path.join(__dirname, '..', 'workers', 'storeWorker.js');

/**
 * Runs exactly ONE store's scrape (workers/storeWorker.js -> the existing,
 * unmodified storeScraper.scrapeStore() pipeline) in a short-lived child
 * process, instead of calling scrapeStore() inline in this long-lived
 * process. Ported from the sigma project's isolatedStoreWorker.js — same
 * "fork, run one job, exit, let the OS reclaim everything" pattern, wired
 * up here to proj1's existing config/logger conventions and its richer
 * cancellation model.
 *
 * JavaScript heap, cheerio DOMs, response strings and regex temporaries for
 * that one store are released by the OS the moment the child exits, rather
 * than accumulating in the shared web/worker process across a long job —
 * this is the fix for the gradual RAM creep the browser-recycling watchdog
 * in browserPool.js could only partially catch (that watchdog resets
 * Chromium's own footprint on a threshold/page-count basis; it never
 * touched the surrounding Node process's own growing V8 heap).
 *
 * Only used when config.storeWorkerMode is on (see config.js) —
 * scrapeOrchestrator.js falls back to calling storeScraper.scrapeStore()
 * directly, exactly as before, when it's off.
 */
export function scrapeStoreInWorker(url, countryCode, isCancelled = () => false, requireShopify = true) {
  if (isCancelled()) return Promise.resolve(null);

  return new Promise((resolve) => {
    const child = fork(workerPath, [], {
      // Hard V8 old-space cap per store — see config.js's storeWorkerHeapMb
      // comment for why 128MB is enough per store and safe even with
      // several of these forked back to back.
      execArgv: [`--max-old-space-size=${config.storeWorkerHeapMb}`],
      // Keep the child's stdout/stderr flowing into this process's normal
      // logs (picked up by logger.js/console as usual) rather than being
      // buffered in memory — a buffered pipe would itself become a small
      // memory-retention risk, defeating part of the point of isolating
      // this in the first place.
      silent: false,
      env: { ...process.env },
    });

    let settled = false;
    const settle = (store = null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      clearInterval(cancelPoll);
      resolve(store);
    };

    const timeout = setTimeout(() => {
      logger.warn(`[store worker] Timed out after ${config.storeWorkerTimeoutMs}ms: ${url}`);
      child.kill();
      settle(null);
    }, config.storeWorkerTimeoutMs);
    timeout.unref();

    // Cancellation (user clicked "Stop") can't reach INSIDE an
    // already-running child process's synchronous await chain the way the
    // in-process path's isCancelled() callback could (storeScraper.js
    // checks that callback at every stage boundary — see its own
    // scrapeStoreInternalImpl). The isolated equivalent is: poll
    // isCancelled() from out here and kill the whole child the moment it
    // flips, exactly like the timeout above already does on expiry.
    const cancelPoll = setInterval(() => {
      if (isCancelled()) {
        logger.debug(`[store worker] Job cancelled — killing in-flight worker for ${url}.`);
        child.kill();
        settle(null);
      }
    }, 300);
    cancelPoll.unref();

    child.on('message', (message) => {
      if (message?.type === 'result') settle(message.store);
      else if (message?.type === 'error') {
        logger.warn(`[store worker] ${url}: ${message.error}`);
        settle(null);
      }
    });
    child.on('error', (err) => {
      logger.warn(`[store worker] Failed to start for ${url}: ${err.message}`);
      settle(null);
    });
    child.on('exit', (code, signal) => {
      if (!settled && (code !== 0 || signal)) {
        logger.warn(
          `[store worker] Exited before returning a result for ${url} (code ${code}, signal ${signal || 'none'}).`
        );
      }
      settle(null);
    });

    child.send({ url, countryCode, requireShopify });
  });
}

export default { scrapeStoreInWorker };