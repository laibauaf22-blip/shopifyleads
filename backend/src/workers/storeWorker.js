import { scrapeStore } from '../services/storeScraper.js';
import { closeBrowser } from '../services/browserPool.js';
import logger from '../utils/logger.js';

/**
 * This file is never imported directly — it's only ever run as a forked
 * child process (see services/isolatedStoreWorker.js's `fork(workerPath)`).
 * Its whole job is: receive ONE {url, countryCode} message, run the exact
 * same storeScraper.scrapeStore() pipeline that used to run inline in the
 * long-lived web/worker process, send the result back over IPC, then exit.
 *
 * Nothing about storeScraper.js/extractors.js/browserPool.js itself needed
 * to change for this to work — scrapeStore() was already a plain, self-
 * contained async function. Running it inside its own short-lived process
 * instead of the shared long-lived one is what actually fixes the gradual
 * RAM creep: when this process exits, the OS reclaims 100% of whatever it
 * used (V8 heap, cheerio DOMs, any Chromium this particular store needed)
 * immediately, instead of that memory sitting in the shared process's heap
 * until the next GC pass or browser recycle gets around to it.
 */

process.on('unhandledRejection', (reason) => {
  logger.error('[store worker] Unhandled promise rejection (worker exiting):', reason);
});
process.on('uncaughtException', (err) => {
  logger.error('[store worker] Uncaught exception (worker exiting):', err);
});

function send(message) {
  // process.send only exists when this process was actually fork()'d by a
  // parent (as opposed to being run directly with `node storeWorker.js`,
  // e.g. by accident) — guard so a stray manual run fails loudly via the
  // exit code instead of throwing on a missing method.
  if (process.send) process.send(message);
}

process.on('message', async ({ url, countryCode, requireShopify = true } = {}) => {
  if (!url || !countryCode) {
    send({ type: 'error', error: 'Store worker received an invalid scrape request (missing url/countryCode).' });
    process.exit(1);
    return;
  }

  try {
    // No isCancelled callback passed through here on purpose — cancellation
    // for an isolated store is handled one level up, by
    // isolatedStoreWorker.js killing this whole process. See that file's
    // comment on cancelPoll for why (a plain IPC message can't interrupt a
    // synchronous await chain mid-flight the way an in-process callback
    // could, so "kill the process" is the isolated equivalent).
    //
    // requireShopify comes straight from the parent's job.source check
    // (scrapeOrchestrator.js) — false only for Custom Query jobs, so this
    // forked-process path stays in sync with the in-process path in
    // storeScraper.js.
    const store = await scrapeStore(url, countryCode, () => false, requireShopify);
    send({ type: 'result', store: store || null });
  } catch (err) {
    logger.warn(`[store worker] scrapeStore threw for ${url}: ${err.message}`);
    send({ type: 'error', error: err.message || 'Store worker failed.' });
  } finally {
    // Most stores never touch Puppeteer at all (axios-only path), so this
    // is usually a no-op. For the ones that DO launch a local Chromium
    // inside this process, close it explicitly before exiting so Chromium's
    // own child processes shut down cleanly instead of being orphaned by
    // process.exit() below.
    try {
      await closeBrowser();
    } catch {
      // already logged inside closeBrowser() itself
    }
    process.exit(0);
  }
});