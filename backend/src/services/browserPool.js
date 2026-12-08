import pidusage from 'pidusage';
import fs from 'fs/promises';
import config from '../config.js';
import logger from '../utils/logger.js';

// --- Anti-detection (stealth) ------------------------------------------
// Plain Puppeteer leaves several obvious fingerprints in place —
// `navigator.webdriver === true`, a missing `window.chrome` object, a
// headless-flavoured User-Agent/plugins list, etc. — that most anti-bot
// systems (Cloudflare, PerimeterX, Akamai, Sucuri, and even many stores'
// own simpler bot checks) check for directly. That's a much more likely
// reason a store's HTML "just doesn't come through" than request speed —
// see the STORE_CONCURRENCY / MIN_REQUEST_INTERVAL_MS comments below,
// which already throttle fairly conservatively.
//
// puppeteer-extra + puppeteer-extra-plugin-stealth patches those
// fingerprints away (same launch()/connect() API, no other code changes
// needed). Both the plain `puppeteer` package (used locally) AND
// `puppeteer-core` (used on constrained hosts + the remote-overflow
// connect() below) are wrapped, so stealth applies everywhere Puppeteer is
// used, not just locally.
/**
 * Shared Puppeteer browser instance.
 *
 * On Vercel AND on Heroku (both memory-constrained hosted environments),
 * we use puppeteer-core + @sparticuz/chromium — a Chromium build that's
 * ~3-4x lighter on RAM than the full Google Chrome that the plain
 * `puppeteer` package downloads. Heroku doesn't set VERCEL, but it always
 * sets DYNO, so we detect "constrained host" via either one.
 *
 * On your local computer (neither var set), we still use the normal
 * puppeteer package for easier local debugging.
 */
const isConstrainedHost = !!process.env.VERCEL || !!process.env.DYNO;
const isHeroku = !!process.env.DYNO;

// --- Lazy-loaded Puppeteer stack ----------------------------------------
// puppeteer-extra + the stealth plugin (dozens of evasion modules) +
// puppeteer + @sparticuz/chromium used to be imported at the TOP of this
// file. Since storeScraper.js imports this file, that meant EVERY process
// paid for the whole stack the moment it started: the web dyno, the worker
// dyno, AND every short-lived forked store worker (isolatedStoreWorker.js
// forks one per store) — even though Chromium is OFF by default
// (BROWSER_FALLBACK_ENABLED=false) and most stores never touch it. That is
// tens of MB of RSS per process, plus slower fork start-up, for code that
// never runs.
//
// The stack is now loaded on first real use (first local launch or first
// remote connect) and cached. Behaviour once loaded is identical: same
// wrappers, same stealth plugins, same launch/connect options — this only
// moves WHEN the modules are loaded, so scraping accuracy and results are
// unchanged.
let puppeteerStackPromise = null;

function loadPuppeteerStack() {
  if (!puppeteerStackPromise) {
    puppeteerStackPromise = (async () => {
      const [{ addExtra }, { default: StealthPlugin }, { default: puppeteerCoreBase }] = await Promise.all([
        import('puppeteer-extra'),
        import('puppeteer-extra-plugin-stealth'),
        import('puppeteer-core'),
      ]);

      // Stealth patches the usual automation fingerprints (navigator.webdriver,
      // window.chrome, headless UA/plugins ...). Applied to puppeteer-core
      // (hosted launches + remote connect) and, locally, to full puppeteer.
      const puppeteerCore = addExtra(puppeteerCoreBase);
      puppeteerCore.use(StealthPlugin());

      let puppeteer = null;
      let chromium = null;
      if (isConstrainedHost) {
        chromium = (await import('@sparticuz/chromium')).default;
        // The scraper only needs DOM execution and HTML extraction. Sparticuz
        // enables a software graphics stack by default, which extracts/loads
        // SwiftShader and consumes memory without helping this workload.
        chromium.setGraphicsMode = false;
      } else {
        const { default: puppeteerBase } = await import('puppeteer');
        puppeteer = addExtra(puppeteerBase);
        puppeteer.use(StealthPlugin());
      }
      return { puppeteer, puppeteerCore, chromium };
    })().catch((err) => {
      puppeteerStackPromise = null; // allow a retry on the next call
      throw err;
    });
  }
  return puppeteerStackPromise;
}

// Extra Chromium flags that specifically cut memory on small dynos/boxes.
//
// NOTE: --single-process and --no-zygote must not be used on Heroku. They
// fold every tab's renderer into ONE OS process (Chromium's
// browser + renderer all sharing one address space). That sounds like it
// should save memory, but it backfires for a long job that opens/closes
// many pages in a row: multi-process Chromium (the default) gives each tab
// its OWN OS process, so when withPage() calls page.close(), the OS
// reclaims that tab's memory immediately. With --single-process there is
// no separate process to kill — everything lives in one address space that
// only shrinks back down when the WHOLE browser is closed. Heroku instead
// uses Chromium's normal process isolation and closes the entire browser
// after each rendered page.
// @sparticuz/chromium includes both flags in `chromium.args`, so launchBrowser
// explicitly filters them on Heroku below; merely omitting them here is not
// enough.
const LOW_MEMORY_ARGS = [
  '--disable-gpu',
  '--disable-dev-shm-usage',
  '--disable-extensions',
  '--disable-background-networking',
  '--blink-settings=imagesEnabled=false',
  '--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  // Caps Chromium's own V8 JS heap. Lower than before (128 vs 256) since
  // puppeteerConcurrency keeps hosted-browser tab counts small (see
  // storeScraper.js) — trade-off: a store with an unusually heavy
  // JS-rendered page could hit this ceiling and have that one page crash
  // rather than slowly balloon memory; storeScraper.js already retries/
  // falls back on a failed Puppeteer fetch, so a rare crash there just
  // costs one retry, not a dyno-wide crash.
  '--js-flags=--max-old-space-size=128',
];

// Extra flag on top of the stealth plugin above — removes one more
// commonly-checked automation fingerprint (the `Object.defineProperty`
// that marks the browser as automated shows up as an extra Chromium
// feature flag unless this is disabled explicitly).
const STEALTH_ARGS = ['--disable-blink-features=AutomationControlled'];

let browserPromise = null;
let launching = false;

// --- Remote overflow browser (Browserless.io / Steel.dev) --------------
// Completely inert unless config.remoteBrowserWsEndpoint is set. When it
// IS set, this is a second, independent Puppeteer connection (via
// puppeteer-core's connect(), not launch() — we don't own this Chromium
// process, a third-party service does) that withPage() falls over to when
// the local browser is either busy or over its memory threshold. See
// shouldUseRemoteBrowser() below for the exact routing decision.
let remoteBrowserPromise = null;
let activeRemotePages = 0;

// --- Browser recycling ------------------------------------------------
// A long, broad job (e.g. "Furniture" across a whole country) can push
// the ONE shared browser instance through hundreds of pages back to
// back. Even though every page.close() succeeds, Chromium doesn't always
// fully release memory between pages, so RAM creeps up over the job and
// peaks right near the end — exactly when the backend needs to stay
// responsive to the frontend's progress polling. Closing and relaunching
// the browser every N pages resets that footprint periodically.
//
// `activePages` tracks how many scrapes are CURRENTLY using the browser
// (there can be several at once — see STORE_CONCURRENCY). We only ever
// recycle once that hits 0, so a recycle never closes the browser out
// from under a store that's mid-scrape.
let activePages = 0;
let pagesServedSinceLaunch = 0;

// Every open Puppeteer page (across all in-flight scrapes) is tracked here
// so a job cancellation can force them closed immediately instead of
// waiting for their in-flight page.goto()/page.content() to finish on its
// own. Closing a page while it's mid-navigation makes that pending promise
// reject right away, which the caller already catches (see storeScraper.js
// try/catch around every fetchHtmlWithPuppeteer() call).
//
// NOTE: the browser instance is shared/global (not per-job), so this closes
// EVERY currently-open page, not just the cancelled job's. In practice only
// one search job is ever active at a time (the frontend form is disabled
// while a job is running), so this is safe — but it's worth knowing if that
// ever changes.
const openPages = new Set();

// Small helper used by every granular memory log line below — logs the
// Node process's own RSS/heap (process.memoryUsage(), zero extra deps) so
// launch/page-close/browser-close events all report memory in the same
// shape as scrapeOrchestrator.js's per-job logs.
function logProcessMemory(label) {
  const mem = process.memoryUsage();
  logger.info(
    `[MEMORY ${label}] RSS: ${(mem.rss / 1024 / 1024).toFixed(1)}MB | ` +
      `Heap: ${(mem.heapUsed / 1024 / 1024).toFixed(1)}MB / ${(mem.heapTotal / 1024 / 1024).toFixed(1)}MB`
  );
}

async function launchBrowser() {
  logger.info('Launching shared Puppeteer browser instance...');
  logProcessMemory('before browser launch');

  const { puppeteer, puppeteerCore, chromium } = await loadPuppeteerStack();

  const browser = isConstrainedHost
    ? await puppeteerCore.launch({
        args: [...chromium.args, ...LOW_MEMORY_ARGS, ...STEALTH_ARGS],
        executablePath: await chromium.executablePath(),
        headless: true,
      })
    : await puppeteer.launch({
        headless: config.puppeteerHeadless,
        args: ['--no-sandbox', '--disable-setuid-sandbox', ...LOW_MEMORY_ARGS, ...STEALTH_ARGS],
      });

  browser.on('disconnected', () => {
    logger.warn('Puppeteer browser disconnected. Will relaunch on next use.');
    browserPromise = null;
  });

  pagesServedSinceLaunch = 0;
  logProcessMemory('after browser launch');
  return browser;
}

export async function getBrowser() {
  if (!browserPromise) {
    launching = true;
    browserPromise = launchBrowser().finally(() => {
      launching = false;
    });
  }
  try {
    return await browserPromise;
  } catch (err) {
    browserPromise = null;
    throw err;
  }
}

// Closes the current browser (if idle) so the NEXT getBrowser() call
// launches a fresh one. Safe to call anytime — it's a no-op while pages
// are still active, or while neither recycle condition (below) is met yet.
//
// Two independent triggers, either one is enough to recycle:
//  1. Real memory: whole-container cgroup usage where available, otherwise
//     the Chromium parent process's RSS, crosses memoryRecycleThresholdMb.
//  2. Page count: config.maxPagesPerBrowser served since launch — kept as
//     an independent lifecycle limit even when memory measurement works.
// Reads the LOCAL shared browser's actual RSS via pidusage, in MB.
// Returns null if the browser isn't up yet or pidusage can't read it (e.g.
// right after launch, or a restricted container) — callers treat null as
// "unknown, don't trigger anything based on it" rather than 0.
//
// CAVEAT (why this is now only a FALLBACK, not the primary signal): this
// only reads the ONE process at browser.process().pid — Chromium's main
// browser process. Since --single-process/--no-zygote were removed (see
// LOW_MEMORY_ARGS comment above), every renderer runs in its OWN separate
// child PID that this call never sees. So a page with a heavy renderer
// could push the dyno's real memory way up while this function kept
// reporting a small, flat number — the watchdog was effectively blind to
// most of Chromium's actual footprint. Kept only for hosts where cgroup
// accounting (getDynoMemoryMb() below) isn't available, e.g. local
// Windows/Mac dev outside a Linux container.
async function getLocalRssMb() {
  const browser = await browserPromise?.catch(() => null);
  const pid = browser?.process?.()?.pid;
  if (!pid) return null;
  try {
    const stats = await pidusage(pid);
    return stats.memory / 1024 / 1024;
  } catch (err) {
    logger.debug(`pidusage check failed: ${err.message}`);
    return null;
  }
}

// --- Whole-dyno memory via Linux cgroup accounting -----------------------
// This is the number that actually matters: Heroku computes R14/R15 off the
// WHOLE container's memory (Node process + Chromium's main process + every
// one of Chromium's renderer/GPU child processes combined), not any single
// PID. Reading it straight from the cgroup gives us the exact same figure
// Heroku itself uses, with zero extra dependencies (pure Node `fs`).
//
// cgroup v2 (current Heroku generation, most modern container hosts):
//   /sys/fs/cgroup/memory.current
// cgroup v1 (older hosts):
//   /sys/fs/cgroup/memory/memory.usage_in_bytes
//
// Neither path exists on a non-Linux-container host (e.g. local Windows/Mac
// dev) — resolveCgroupMemoryPath() probes once and caches the result (or
// caches "not available" as null) so every other call is a single file read,
// not a repeated existence-check.
const CGROUP_V2_MEMORY_CURRENT = '/sys/fs/cgroup/memory.current';
const CGROUP_V1_MEMORY_USAGE = '/sys/fs/cgroup/memory/memory.usage_in_bytes';

// undefined = not probed yet; null = probed, not available on this host;
// otherwise the resolved path string.
let cgroupMemoryPath;

async function resolveCgroupMemoryPath() {
  for (const candidate of [CGROUP_V2_MEMORY_CURRENT, CGROUP_V1_MEMORY_USAGE]) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

// Returns the WHOLE dyno/container's current memory usage in MB (Node +
// Chromium main process + all of Chromium's child processes combined), or
// null if cgroup accounting isn't available on this host — callers should
// fall back to getLocalRssMb() in that case, exactly like the old
// pidusage-unavailable fallback already worked.
async function getDynoMemoryMb() {
  if (cgroupMemoryPath === undefined) {
    cgroupMemoryPath = await resolveCgroupMemoryPath();
    if (cgroupMemoryPath) {
      logger.info(`Memory watchdog: using cgroup accounting at ${cgroupMemoryPath} (whole-dyno RSS).`);
    } else {
      logger.info('Memory watchdog: no cgroup memory file found on this host — falling back to per-process pidusage.');
    }
  }
  if (!cgroupMemoryPath) return null;
  try {
    const raw = await fs.readFile(cgroupMemoryPath, 'utf8');
    const bytes = parseInt(raw.trim(), 10);
    if (!Number.isFinite(bytes)) return null;
    return bytes / 1024 / 1024;
  } catch (err) {
    logger.debug(`cgroup memory read failed: ${err.message}`);
    return null;
  }
}

// Single entry point both maybeRecycleBrowser() and shouldUseRemoteBrowser()
// use to get "how much memory is actually in play right now". Prefers the
// whole-dyno cgroup number; only falls back to the single-process pidusage
// number when cgroup accounting isn't available at all on this host.
async function getMemorySignalMb() {
  const dynoMb = await getDynoMemoryMb();
  if (dynoMb !== null) return { mb: dynoMb, source: 'cgroup (whole dyno)' };
  const rssMb = await getLocalRssMb();
  if (rssMb !== null) return { mb: rssMb, source: 'pidusage (Chromium main process only)' };
  return { mb: null, source: null };
}

async function maybeRecycleBrowser() {
  if (activePages > 0) return; // wait for the browser to go idle first

  const { mb: rssMb, source } = await getMemorySignalMb();
  const memoryLimitReached = rssMb !== null && rssMb >= config.memoryRecycleThresholdMb;
  const pageLimitReached = pagesServedSinceLaunch >= config.maxPagesPerBrowser;

  // These are independent safeguards. Previously the page limit was checked
  // only when RSS measurement failed, so MAX_PAGES_PER_BROWSER=1 would do
  // nothing on Heroku whenever cgroup accounting was available.
  if (memoryLimitReached || pageLimitReached) {
    logger.info(
      `Recycling shared Puppeteer browser — ${
        memoryLimitReached
          ? `${rssMb.toFixed(0)}MB via ${source} (threshold ${config.memoryRecycleThresholdMb}MB)`
          : `${pagesServedSinceLaunch} page(s) served (limit ${config.maxPagesPerBrowser})`
      }.`
    );
    await closeBrowser();
  }
}

// --- Routing: local vs remote overflow browser --------------------------
// Decides, for ONE incoming withPage() call, whether it should be served by
// the local shared browser or handed off to the remote Browserless/Steel
// browser instead. Two independent triggers, either one is enough:
//  1. Local is already "busy": every local Puppeteer slot
//     (config.puppeteerConcurrency, enforced by storeScraper.js's
//     puppeteerLimiter) is currently in use. Rather than let this call sit
//     queued behind the Bottleneck limiter waiting for a local slot to free
//     up, it goes to the remote browser immediately instead.
//  2. Local RSS is already over config.remoteOverflowThresholdMb — the
//     local browser is getting heavy, so new pages are diverted to the
//     remote browser to keep local memory from climbing further, instead
//     of only reacting once memoryRecycleThresholdMb forces a full
//     recycle (which briefly drops the local browser entirely).
// Returns false immediately (no pidusage call, no overhead at all) if
// config.remoteBrowserWsEndpoint isn't set — existing deployments that
// never configured a remote browser are completely unaffected.
async function shouldUseRemoteBrowser() {
  if (!config.remoteBrowserWsEndpoint) return false;
  // FORCE_REMOTE_BROWSER=true skips local Chromium entirely — every page,
  // including the first one of the whole process's lifetime, goes remote.
  // See config.js's forceRemoteBrowser for why this exists (small-dyno
  // memory budget). Checked before activePages/RSS below since there's no
  // local browser to be "busy" or have an RSS to read in this mode.
  if (config.forceRemoteBrowser) return true;
  if (activePages >= config.puppeteerConcurrency) return true;
  const { mb: rssMb } = await getMemorySignalMb();
  return rssMb !== null && rssMb >= config.remoteOverflowThresholdMb;
}

async function connectRemoteBrowser() {
  logger.info('Connecting to remote overflow browser (Browserless/Steel)...');
  const { puppeteerCore } = await loadPuppeteerStack();
  const browser = await puppeteerCore.connect({
    browserWSEndpoint: config.remoteBrowserWsEndpoint,
  });
  browser.on('disconnected', () => {
    logger.warn('Remote overflow browser disconnected. Will reconnect on next use.');
    remoteBrowserPromise = null;
  });
  return browser;
}

// Exported mainly for symmetry/testing — normal flow goes through
// withPage(), which calls this internally only when shouldUseRemoteBrowser()
// says to.
export async function getRemoteBrowser() {
  if (!config.remoteBrowserWsEndpoint) {
    throw new Error('Remote browser overflow is not configured (set BROWSERLESS_WS_ENDPOINT).');
  }
  if (!remoteBrowserPromise) {
    remoteBrowserPromise = connectRemoteBrowser().catch((err) => {
      remoteBrowserPromise = null;
      throw err;
    });
  }
  return remoteBrowserPromise;
}

export async function closeRemoteBrowser() {
  if (!remoteBrowserPromise) return;
  const current = remoteBrowserPromise;
  remoteBrowserPromise = null;
  activeRemotePages = 0;
  try {
    const browser = await current;
    // disconnect(), not close() — close() would tell Browserless/Steel to
    // KILL the remote session; disconnect() just drops our local WebSocket
    // connection so the service can clean the session up on its own side.
    await withTimeout(browser.disconnect(), CLOSE_TIMEOUT_MS, 'remoteBrowser.disconnect()');
    logger.info('Disconnected from remote overflow browser.');
  } catch (err) {
    logger.warn(`Error disconnecting from remote overflow browser: ${err.message}`);
  }
}

async function withLocalPage(fn) {
  const browser = await getBrowser();
  activePages += 1;
  let page = null;
  try {
    page = await browser.newPage();
    openPages.add(page);
    return await fn(page);
  } finally {
    if (page) {
      openPages.delete(page);
      try {
        await withTimeout(page.close(), CLOSE_TIMEOUT_MS, 'page.close()');
      } catch (err) {
        logger.debug(`Failed to close Puppeteer page cleanly: ${err.message}`);
      }
      pagesServedSinceLaunch += 1;
    }
    activePages = Math.max(0, activePages - 1);
    logProcessMemory(`after local page close (page #${pagesServedSinceLaunch} since launch)`);
    await maybeRecycleBrowser().catch((err) => {
      logger.warn(`Failed to recycle Puppeteer browser: ${err.message}`);
    });
  }
}

async function withRemotePage(fn) {
  const browser = await getRemoteBrowser();
  activeRemotePages += 1;
  logger.debug(
    `Local browser busy/over threshold — using REMOTE overflow browser for this page (${activeRemotePages} remote page(s) active).`
  );
  const page = await browser.newPage();
  openPages.add(page);
  try {
    return await fn(page);
  } finally {
    openPages.delete(page);
    try {
      await withTimeout(page.close(), CLOSE_TIMEOUT_MS, 'remote page.close()');
    } catch (err) {
      logger.debug(`Failed to close remote Puppeteer page cleanly: ${err.message}`);
    }
    activeRemotePages -= 1;
    logProcessMemory(`after remote page close (${activeRemotePages} remote page(s) still active)`);
  }
}

export async function withPage(fn) {
  if (await shouldUseRemoteBrowser()) {
    try {
      return await withRemotePage(fn);
    } catch (err) {
      // Remote overflow is a "nice to have" — a bad token, a Browserless
      // plan limit, a network blip to the remote service, etc. should
      // never sink a store scrape that the LOCAL browser could have
      // handled fine. Fall back to local instead of throwing.
      logger.warn(`Remote overflow browser failed, falling back to local browser: ${err.message}`);
      return withLocalPage(fn);
    }
  }
  return withLocalPage(fn);
}

// How long we'll wait for a single Puppeteer page (or the whole browser) to
// close before giving up on it. Without this, a page stuck mid-navigation
// when force-closed on cancel can hang its close() call forever — and since
// every job shares ONE browser instance/connection, that single stuck close
// can wedge the connection for every job that comes after it, not just the
// cancelled one. That's what used to make the whole app look "frozen" and
// need a hard refresh: the cancelled job's UI would unlock fine, but the
// NEXT scrape's very first Puppeteer page request would silently hang
// forever waiting on the same dead browser connection.
const CLOSE_TIMEOUT_MS = 5000;

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)),
  ]);
}

// Force-closes every currently-open page (i.e. every store scrape that's
// mid-flight through Puppeteer right now). Called on job cancellation so a
// slow page.goto()/page.content() doesn't keep the backend busy for the
// rest of that store's navigation timeout. Each page.close() here makes the
// corresponding pending promise in withPage()'s `fn` reject, and the
// `finally` above still runs normally to clean up bookkeeping.
export async function closeActivePages() {
  const pages = Array.from(openPages);
  if (pages.length === 0) return;
  logger.info(`Cancelling: force-closing ${pages.length} in-flight Puppeteer page(s).`);
  const results = await Promise.allSettled(
    pages.map((page) => withTimeout(page.close(), CLOSE_TIMEOUT_MS, 'page.close()'))
  );
  const anyStuck = results.some((r) => r.status === 'rejected');
  if (anyStuck) {
    // A page that won't close within the timeout usually means the whole
    // DevTools protocol connection is wedged, not just that one tab —
    // recycle BOTH connections (local browser + remote overflow, if it was
    // ever connected) so the NEXT job's getBrowser()/getRemoteBrowser()
    // calls start fresh instead of hanging on the same dead connection.
    // Both are safe/no-ops if that connection was never opened.
    logger.warn('A Puppeteer page did not close in time on cancel — recycling browser connection(s).');
    await Promise.allSettled([closeBrowser(), closeRemoteBrowser()]);
  }
}

export async function closeBrowser() {
  if (!browserPromise) return;
  const currentBrowserPromise = browserPromise;
  // Reset immediately (before we even try to close) so that if the close
  // call below hangs, every OTHER concurrent/future getBrowser() call still
  // launches a brand-new browser right away instead of waiting on this one.
  browserPromise = null;
  activePages = 0;
  pagesServedSinceLaunch = 0;
  try {
    logProcessMemory('before browser close');
    const browser = await currentBrowserPromise;
    await withTimeout(browser.close(), CLOSE_TIMEOUT_MS, 'browser.close()');
    logger.info('Shared Puppeteer browser closed.');
    logProcessMemory('after browser close');
  } catch (err) {
    logger.warn(`Error closing Puppeteer browser: ${err.message}`);
  }
}

// Used by memoryGuard.js under HIGH memory pressure: closes the shared local
// Chromium if (and only if) nothing is using it right now, so its memory is
// returned to the OS. The next page that needs a browser launches a fresh one
// automatically (getBrowser() already does that). Returns true if it closed one.
export async function trimIdleBrowser() {
  if (!browserPromise || launching || activePages > 0) return false;
  await closeBrowser();
  return true;
}

export function isLaunching() {
  return launching;
}

export default {
  getBrowser,
  getRemoteBrowser,
  withPage,
  closeBrowser,
  closeRemoteBrowser,
  closeActivePages,
};