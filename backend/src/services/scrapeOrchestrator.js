import pLimit from 'p-limit';
import config from '../config.js';
import logger from '../utils/logger.js';
import jobManager from '../jobs/jobManager.js';
import statsService from './statsService.js';
import { buildQuery, fetchSearchResults } from './searchService.js';
import { fetchCatalogResults } from './shopifyCatalogService.js';
import { scrapeStore } from './storeScraper.js';
import { scrapeStoreInWorker } from './isolatedStoreWorker.js';
import { dedupeStores, filterAuthenticContacts } from './dedupe.js';
import { CALLING_CODE_TO_ISO2 } from '../utils/callingCodeToIso2.js';
import sheetsService from './sheetsService.js';
import { runZipBatchSearch } from './zipBatchManager.js';
import { waitForMemoryRoom } from './memoryGuard.js';
import leadPersistenceService from './leadPersistenceService.js';
import guestLimitService from './guestLimitService.js';
import { isPreviewQualifyingLead } from './guestPreviewService.js';
import { normalizeDomain } from './dedupe.js';
import { qualifiesForFocus, sortByFocus } from './leadFocusService.js';

// Single, process-wide limiter for ALL store scrapes across EVERY job this
// process runs — created once, here, at module load. This replaces the old
// per-job `pLimit(config.storeConcurrency)` that used to live inside
// runScrapeJob() (a fresh instance every call, so it could only ever cap
// concurrency WITHIN one job — N simultaneous jobs meant N independent
// pools, with no ceiling on the total). See config.js's
// globalStoreConcurrency comment for the full reasoning.
const globalStoreLimit = pLimit(config.globalStoreConcurrency);

// Fixed-size worker-pool runner. Unlike `items.map(item => limit(() =>
// worker(item)))`, which immediately allocates ONE promise + closure per
// item (so a 700-URL job holds 700 pending promises in memory even though
// only `concurrency` of them are ever actually running at once), this
// keeps only `concurrency` promises in flight at any time: each worker
// loop pulls the next item from a shared index only once its previous
// item has fully resolved. Heap pressure stays flat whether `items` has 7
// entries or 7000. `globalStoreLimit` (the cross-job cap) is still applied
// inside `worker` itself for each item, so the cross-job ceiling is
// unchanged — this only changes how the per-job task list is generated.
async function processWithWorkerPool(items, concurrency, worker) {
  if (items.length === 0) return;
  let nextIndex = 0;
  const poolSize = Math.max(1, Math.min(concurrency, items.length));
  const workers = Array.from({ length: poolSize }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      await worker(items[index], index);
    }
  });
  await Promise.all(workers);
}

// Per-job memory snapshot — logged once right before store scraping starts
// and once right after it ends, so a spike can be traced back to a specific
// job in the logs (the global 3-second RUNTIME RAM interval in index.js
// tells you memory is climbing, but not WHICH job caused it on a busy
// dyno). Uses process.memoryUsage() (Node-process-only, no extra
// dependency) rather than browserPool's cgroup/pidusage reader — this is
// specifically "how much did the Node process itself grow across this
// job", independent of whatever the browser watchdog is tracking.
function logJobMemory(jobId, label) {
  const mem = process.memoryUsage();
  logger.info(
    `[job ${jobId}] [MEMORY ${label}] RSS: ${(mem.rss / 1024 / 1024).toFixed(1)}MB | ` +
      `Heap: ${(mem.heapUsed / 1024 / 1024).toFixed(1)}MB / ${(mem.heapTotal / 1024 / 1024).toFixed(1)}MB`
  );
}

async function runGoogleSearch(jobId, job) {
  const query = buildQuery(job.countryCode, job.countryName, job.zipCode, job.productType, job.customQuery, job.rawQuery, false);
  logger.info(`[job ${jobId}] Google search query: ${query}`);

  const pageLimit = job.maxPages || config.autoPaginationSafetyCeiling;

  return fetchSearchResults(
    query,
    pageLimit,
    (pageIndex, totalUrls) => {
      jobManager.updateProgress(jobId, {
        searchPagesScraped: pageIndex,
        totalUrlsFound: totalUrls,
      });
    },
    () => jobManager.getJob(jobId)?.cancelled,
    job.countryCode
  );
}

async function runCatalogSearch(jobId, job) {
  const catalogCountryCode = job.countryCode;
  const catalogCountryName = job.countryName;
  const catalogTown = job.zipCode;

  const iso2 = CALLING_CODE_TO_ISO2[catalogCountryCode];
  const catalogCountries = iso2 ? [iso2] : [];

  logger.info(
    `[job ${jobId}] Shopify Catalog search. Niche: ${job.productType} ` +
      `(${catalogCountryName || catalogCountryCode}${catalogTown ? `, ${catalogTown}` : ''})`
  );

  return fetchCatalogResults(
    job.productType,
    catalogCountries,
    catalogTown,
    (pageIndex, totalUrls) => {
      jobManager.updateProgress(jobId, {
        searchPagesScraped: pageIndex,
        totalUrlsFound: totalUrls,
      });
    },
    () => jobManager.getJob(jobId)?.cancelled
  );
}

// Discovery stage, unified for both the normal single-search path AND the
// optional ZIP-batch path. Returns `urlToZips` as null for the normal path
// (nothing to attach — behaves exactly as before); ZIP-batch mode returns a
// Map so each scraped store can be tagged with the ZIP(s) that found it.
async function runSearch(jobId, job, zipState) {
  if (job.zipCodes && job.zipCodes.length > 0) {
    const result = await runZipBatchSearch(jobId, job, {
      onZipStatus: (zip, status, extra) => {
        const current = jobManager.getJob(jobId);
        if (!current) return;
        const zipProgress = { ...(current.progress.zipProgress || {}) };
        if (extra?.zipResults) {
          // init call — seed every zip as "waiting"
          Object.assign(zipProgress, extra.zipResults);
        } else if (zip) {
          zipProgress[zip] = { status, leads: extra?.leads || 0, error: extra?.error };
        }
        const activeZipCodes = Object.entries(zipProgress)
          .filter(([, v]) => v.status === 'running')
          .map(([z]) => z);
        const completedZipCodes = Object.values(zipProgress).filter((v) =>
          ['completed', 'failed', 'skipped'].includes(v.status)
        ).length;
        jobManager.updateProgress(jobId, { zipProgress, activeZipCodes, completedZipCodes });

        // Mirror each ZIP's status into the permanent per-ZIP state and save
        // it to Postgres, so the Progress Report can show which ZIPs worked
        // (green) and which didn't (red) even after a cancel/failure.
        if (zipState) {
          if (extra?.zipResults) {
            Object.entries(extra.zipResults).forEach(([z, v]) => {
              zipState[z] = { ...(zipState[z] || {}), status: v.status, leads: v.leads || 0 };
            });
          } else if (zip) {
            zipState[zip] = {
              ...(zipState[zip] || {}),
              status,
              leads: extra?.leads || 0,
              ...(extra?.error ? { error: String(extra.error).slice(0, 300) } : {}),
            };
          }
          leadPersistenceService.saveZipResults(jobId, zipState);
        }
      },
      onAggregateProgress: ({ totalUrlsFound }) => {
        jobManager.updateProgress(jobId, { totalUrlsFound });
      },
      isCancelled: () => jobManager.getJob(jobId)?.cancelled,
    });

    return {
      urls: result.urls,
      urlToZips: result.urlToZips,
      noProviderConfigured: result.noProviderConfigured,
      failed: result.failed,
      providerErrors: result.providerErrors,
    };
  }

  if (job.source === 'shopify_catalog') {
    const result = await runCatalogSearch(jobId, job);
    return { ...result, candidateUrls: undefined, urls: result.urls, urlToZips: null };
  }

  const result = await runGoogleSearch(jobId, job);
  return { ...result, urls: result.urls, urlToZips: null };
}

// Wraps the real scrape (runScrapeJobInner below) with a once-a-minute DB
// heartbeat for the whole time the job is running. That heartbeat is how the
// app tells a live job apart from a zombie left by a crashed/restarted
// process (see leadPersistenceService.claimJobSlot / jobReconciliationService).
const JOB_HEARTBEAT_INTERVAL_MS = 60 * 1000;
export async function runScrapeJob(jobId) {
  const job = jobManager.getJob(jobId);
  let heartbeat = null;
  if (job?.userId) {
    heartbeat = setInterval(() => {
      leadPersistenceService.touchJobHeartbeat(jobId);
    }, JOB_HEARTBEAT_INTERVAL_MS);
  }
  try {
    await runScrapeJobInner(jobId);
  } finally {
    if (heartbeat) clearInterval(heartbeat);
  }
}

async function runScrapeJobInner(jobId) {
  const job = jobManager.getJob(jobId);
  if (!job) return;

  try {
    logJobMemory(jobId, 'job start');
    jobManager.updateJob(jobId, { status: 'searching' });
    // Fire-and-forget-ish: creates the permanent Progress Report job row
    // (Postgres) alongside the existing in-memory job. No-op for guest
    // jobs (job.userId is null). A DB hiccup here is only logged — it can
    // never stop the actual scrape.
    await leadPersistenceService.startJobRecord(job);

    // Per-ZIP outcome (ZIP-batch jobs only) — persisted to jobs.zipResults as
    // the job runs. Shape: { [zip]: { status, leads, found, processed, error } }
    const zipState = {};

    const { urls: candidateUrls, urlToZips, noProviderConfigured, failed, providerErrors } = await runSearch(
      jobId,
      job,
      zipState
    );

    if (noProviderConfigured) {
      const errorMsg =
        job.source === 'shopify_catalog'
          ? 'Shopify Catalog is not configured. Set SHOPIFY_CLIENT_ID / SHOPIFY_CLIENT_SECRET in the backend .env file.'
          : 'No search provider is configured. Set SERPER_API_KEY in the backend .env file (sign up free at https://serper.dev).';
      jobManager.updateProgress(jobId, { searchProviderFailed: true });
      jobManager.updateJob(jobId, { status: 'failed', error: errorMsg });
      await leadPersistenceService.finalizeJobStatus(job, { status: 'failed', error: errorMsg });
      return;
    }

    if (failed) {
      const reason = providerErrors?.serper || providerErrors?.google || providerErrors?.bing || providerErrors?.shopify;
      const errorMsg = reason
        ? `Search provider returned an error before any results could be collected: ${reason}`
        : 'No results could be collected from the configured search provider(s). Try again shortly.';
      jobManager.updateProgress(jobId, { searchProviderFailed: true });
      jobManager.updateJob(jobId, { status: 'failed', error: errorMsg });
      await leadPersistenceService.finalizeJobStatus(job, { status: 'failed', error: errorMsg });
      return;
    }

    if (jobManager.getJob(jobId)?.cancelled) {
      jobManager.updateJob(jobId, { status: 'cancelled' });
      await leadPersistenceService.finalizeJobStatus(job, { status: 'cancelled' });
      return;
    }

    logger.info(`[job ${jobId}] Found ${candidateUrls.length} candidate store URLs. Beginning store scraping.`);

    // How many candidate stores each ZIP discovered ("found") — and, further
    // down, how many of them were actually scraped ("processed"). A ZIP only
    // counts as fully done when processed >= found.
    if (urlToZips) {
      Object.keys(zipState).forEach((z) => {
        zipState[z].found = 0;
        zipState[z].processed = 0;
      });
      for (const zips of urlToZips.values()) {
        zips.forEach((z) => {
          if (!zipState[z]) zipState[z] = { status: 'completed', leads: 0, processed: 0 };
          zipState[z].found = (zipState[z].found || 0) + 1;
        });
      }
      leadPersistenceService.saveZipResults(jobId, zipState);
    }
    let lastZipSave = Date.now();

    // Explicit guard: an empty candidate list is already functionally safe
    // (pLimit([]) -> Promise.all([]) resolves immediately below and
    // Puppeteer is never touched), but there was no early-return or log
    // line making that obvious — it just silently fell through the whole
    // scraping block doing nothing. Short-circuit here instead, with a
    // clear log line, and finish the job the same way the normal path
    // does (dedupe/finalize on an empty array is a harmless no-op).
    if (candidateUrls.length === 0) {
      logger.info(`[job ${jobId}] No candidate store URLs found — skipping store scraping stage entirely.`);
      jobManager.updateJob(jobId, { status: 'completed', results: [] });
      jobManager.updateProgress(jobId, { totalToProcess: 0, currentStoreUrl: null });
      await leadPersistenceService.finalizeJobResults(job, [], { status: 'completed' });
      return;
    }

    // Write the Sheets "Search: ... started ..." banner + column header row
    // ONCE, right before store scraping begins, so appendLead() below has
    // something to append rows underneath as each store finishes — live,
    // instead of one big batch write at job end. Fire-and-forget: a slow/
    // failed Sheets call must never delay the actual scrape from starting.
    // No-op if Sheets isn't configured (sheetsService.isEnabled() is false).
    // Skipped for a guest's free preview search (3 sample leads) — those
    // never go to the shared Sheet / database.
    if (!job.guestPreview) {
      sheetsService.writeSearchHeader(job).catch((err) => {
        logger.warn(`[job ${jobId}] Failed to write Sheets search header: ${err.message}`);
      });
    }

    const allCandidateUrls = candidateUrls;

    jobManager.updateJob(jobId, { status: 'scraping' });
    jobManager.updateProgress(jobId, { totalToProcess: allCandidateUrls.length });

    logJobMemory(jobId, 'before store scraping');

    const rawResults = [];

    // Tracks which domains have already had a row written to the live
    // Google Sheet for THIS job. Without this, scraping several different
    // pages of the exact same store (e.g. the search returned 10 different
    // /products/... URLs all on "manchesterhairproducts.com") writes one
    // Sheet row PER PAGE instead of one row per store — every page passes
    // through liveSaveStore() independently, and sheetsService.appendLead()
    // has no dedup logic of its own (it just appends whatever row it's
    // given). The DB live-save (leadPersistenceService.saveLeadLive) already
    // avoids this via an upsert on (jobId, websiteDomain), and the final
    // dedupeStores() pass at job-end cleans up job.results/the DB-backed
    // export either way — but the Sheet is only ever appended to, live,
    // never rewritten, so without this guard it's the one place duplicate
    // per-page rows for the same store were never cleaned up.
    const sheetAppendedDomains = new Set();

    const scrapeOneUrl = (url) =>
      globalStoreLimit(async () => {
        if (jobManager.getJob(jobId)?.cancelled) return null;
        // Guest 10-store limit reached (by this or another concurrent
        // candidate) — stop picking up any further URLs. Already-running
        // candidates finish naturally; see the guest-accounting block
        // below for how a late arrival that would push past 10 is
        // discarded instead of counted.
        if (jobManager.getJob(jobId)?.guestLimitReached) return null;
        // Custom Query: the user's requested number of leads is already
        // found — don't scrape any further candidate URLs.
        if (jobManager.getJob(jobId)?.targetReached) return null;

        // Instant no-op while memory is healthy. Only when the dyno is close to
        // its memory quota does this take a short, bounded breather (while the
        // guard frees memory) instead of letting the whole dyno get killed.
        // The store itself is never skipped. See memoryGuard.js.
        await waitForMemoryRoom(() => jobManager.getJob(jobId)?.cancelled);
        if (jobManager.getJob(jobId)?.cancelled) return null;

        jobManager.updateProgress(jobId, { currentStoreUrl: url });

        try {
          // Process-isolated by default (config.storeWorkerMode) so this
          // store's Cheerio/HTML/regex memory is released by the OS the
          // moment its forked worker exits, instead of accumulating in this
          // long-lived process's own V8 heap over the course of a long job.
          // Falls back to the old inline call when explicitly disabled.
          //
          // requireShopify: false only for Custom Query jobs (source:
          // "custom_query" — see scrapeController.js/searchService.js's
          // buildQuery) — every other source (google/shopify_catalog) keeps
          // requiring an actual Shopify store, exactly as before.
          const requireShopify = job.source !== 'custom_query';
          const store = config.storeWorkerMode
            ? await scrapeStoreInWorker(url, job.countryCode, () => jobManager.getJob(jobId)?.cancelled, requireShopify)
            : await scrapeStore(url, job.countryCode, () => jobManager.getJob(jobId)?.cancelled, requireShopify);

          // Currency-vs-country check (see storeScraper.js/extractors.js's
          // detectCurrencySignal/checkCurrencyMatchesCountry). A confirmed
          // mismatch — the store's own page clearly prices in a different
          // country's currency than the one just searched for — is treated
          // exactly like a non-Shopify site: dropped before it's ever
          // counted, saved, or shown. This is what actually fixes the
          // "Belfast search full of American furniture stores" problem —
          // Shopify Catalog's own country tagging can be wrong/stale, but a
          // store pricing everything in USD when the search was for the
          // United Kingdom is strong first-party evidence the catalog tag
          // was wrong, regardless of what country label it shipped with.
          // 'match' and 'uncertain' (no usable signal either way — e.g. no
          // prices found, or an unsupported country) are both kept, same
          // as before this check existed, so this can only ever REMOVE a
          // clearly-wrong store, never invent a false rejection out of
          // silence.
          if (store && store.locationMatch === 'mismatch') {
            logger.info(
              `[job ${jobId}] Dropping ${url} — currency check found ${store.detectedCurrency} pricing, ` +
                `expected ${store.expectedCurrency} for ${job.countryName || job.countryCode}.`
            );
            return null;
          }

          if (store) {
            store.leadSource = job.source;
            // Only populated in ZIP-batch mode — a normal single search
            // never sets discoveryZip/discoveryZips, same as before.
            if (urlToZips) {
              const zips = Array.from(urlToZips.get(url) || []);
              store.discoveryZip = zips[0] || null;
              store.discoveryZips = zips;
            }

            // Live DB + Google Sheets save — fire-and-forget, called only
            // for a store that's actually being KEPT for this job (see the
            // 3 call sites below, right next to the existing
            // rawResults.push()/jobManager.addResult() bookkeeping). Not
            // called here at the top unconditionally on purpose: for a
            // guest job, a store can still get rejected just below by the
            // 10-store limit ("lost the race" / limit already reached) —
            // saving/appending it live BEFORE that decision would put more
            // rows in the DB/Sheet than the guest was actually shown or
            // allowed. A slow/failed DB write or Sheets API call must
            // never hold up the concurrency-limited scrape loop for the
            // rest of the job — see liveSaveStore() below.
            const liveSaveStore = () => {
              leadPersistenceService.saveLeadLive(job, store).catch((err) => {
                logger.warn(`[job ${jobId}] Live DB save failed for ${store.websiteUrl}: ${err.message}`);
              });
              // See sheetAppendedDomains declaration above — same store,
              // different candidate page (e.g. two different /products/...
              // URLs on the same domain) must only ever produce ONE row in
              // the live Sheet, not one per page scraped.
              const domain = normalizeDomain(store.websiteUrl);
              if (!sheetAppendedDomains.has(domain)) {
                sheetAppendedDomains.add(domain);
                sheetsService.appendLead(job, store).catch((err) => {
                  logger.warn(`[job ${jobId}] Live Sheets append failed for ${store.websiteUrl}: ${err.message}`);
                });
                // Same dedup guard as the Sheets append above — keeps the
                // admin dashboard's Recent Searches table (jobs.leadsFound,
                // read live from Postgres) in step with what's already
                // visible in the Sheet, instead of stuck at 0 until the
                // whole job finishes.
                leadPersistenceService.bumpJobLeadsFoundLive(job, store).catch((err) => {
                  logger.warn(`[job ${jobId}] Live leadsFound bump failed for ${store.websiteUrl}: ${err.message}`);
                });
              }
            };

            // --- Guest 10-store limit accounting ---
            // Only applies when this job belongs to a logged-out guest
            // (job.guestId set — see scrapeController.startScrape). Logged-in
            // users keep the existing unrestricted behavior below.
            const currentJob = jobManager.getJob(jobId);
            if (currentJob?.guestId && currentJob.guestPreview) {
              // Free preview (industry pages): keep ONLY leads that have a real
              // phone AND a real email, up to effectiveLimit (3). Every accepted
              // lead is also recorded against the visitor's PERMANENT free
              // allowance (cookie / device / IP) so a refresh can't claim again.
              // Never saved to the DB / Google Sheet.
              const domain = normalizeDomain(store.websiteUrl);
              const previewLimit = currentJob.effectiveLimit || 3;
              if (
                !currentJob.guestLimitReached &&
                isPreviewQualifyingLead(store) &&
                !currentJob.uniqueDomainsSeen.has(domain)
              ) {
                // Reserve the domain BEFORE the await so two concurrent
                // candidates for the same store can't both be counted.
                currentJob.uniqueDomainsSeen.add(domain);
                const usageResult = await guestLimitService.incrementGuestUsage(
                  currentJob.guestId,
                  currentJob.guestKeys
                );
                if (usageResult.accepted) {
                  rawResults.push(store);
                  jobManager.addResult(jobId, store);
                  if (usageResult.limitReached || currentJob.uniqueDomainsSeen.size >= previewLimit) {
                    jobManager.updateJob(jobId, { guestLimitReached: true });
                  }
                } else {
                  currentJob.uniqueDomainsSeen.delete(domain);
                  jobManager.updateJob(jobId, { guestLimitReached: true });
                }
              }
            } else if (currentJob?.guestId) {
              const domain = normalizeDomain(store.websiteUrl);

              // Same store found via a second candidate URL within THIS
              // job — don't consume another slot of the guest's
              // allowance for it (it'll be dropped anyway by the final
              // dedupeStores() pass below).
              if (currentJob.uniqueDomainsSeen.has(domain)) {
                rawResults.push(store);
                jobManager.addResult(jobId, store);
                liveSaveStore();
              } else if (!currentJob.guestLimitReached) {
                // First time this job has seen this domain -> it wants to
                // consume one guest slot. incrementGuestUsage() is a
                // single atomic, conditional SQL UPDATE (see
                // guestLimitService.js), so even if several concurrent
                // candidates (p-limit) reach this point at the same
                // moment, only as many as there is real remaining room
                // will ever get accepted:true — this is what keeps a
                // guest from ever ending up with an 11th counted store.
                const usageResult = await guestLimitService.incrementGuestUsage(currentJob.guestId, currentJob.guestKeys);

                if (usageResult.accepted) {
                  currentJob.uniqueDomainsSeen.add(domain);
                  rawResults.push(store);
                  jobManager.addResult(jobId, store);
                  liveSaveStore();
                  if (usageResult.limitReached) {
                    jobManager.updateJob(jobId, { guestLimitReached: true });
                  }
                } else {
                  // Lost the race — the guest's allowance filled up in the
                  // moment between this task starting and finishing. Do
                  // NOT persist/count this store; just mark the job so no
                  // further candidates are picked up either.
                  jobManager.updateJob(jobId, { guestLimitReached: true });
                }
              }
              // else: guestLimitReached already true — silently drop this
              // straggler result, same as the "lost the race" branch above.
            } else if (currentJob?.targetLeads) {
              // --- Custom Query: lead type + requested lead count ---
              // Keep ONLY leads that fit the chosen section (calling = phone,
              // email marketing = email, mature = phone AND email), and stop
              // once exactly `targetLeads` different businesses were found.
              // The kept lead still carries ALL its data (phone + email +
              // website...). The check-and-add below has no await in between,
              // so two concurrent candidates can never both take the last slot.
              const domain = normalizeDomain(store.websiteUrl);
              if (currentJob.uniqueDomainsSeen.has(domain)) {
                // Another page of a business that's already counted — not a
                // new lead. In ZIP-batch mode just add this ZIP to the kept one.
                if (urlToZips && store.discoveryZips?.length) {
                  const kept = rawResults.find((r) => normalizeDomain(r.websiteUrl) === domain);
                  if (kept) {
                    kept.discoveryZips = Array.from(new Set([...(kept.discoveryZips || []), ...store.discoveryZips]));
                    if (!kept.discoveryZip) kept.discoveryZip = kept.discoveryZips[0] || null;
                  }
                }
              } else if (!currentJob.targetReached && qualifiesForFocus(store, currentJob.leadFocus)) {
                currentJob.uniqueDomainsSeen.add(domain);
                rawResults.push(store);
                jobManager.addResult(jobId, store);
                liveSaveStore();
                if (currentJob.uniqueDomainsSeen.size >= currentJob.targetLeads) {
                  jobManager.updateJob(jobId, { targetReached: true });
                  jobManager.updateProgress(jobId, { targetReached: true });
                  logger.info(
                    `[job ${jobId}] Requested ${currentJob.targetLeads} ${currentJob.leadFocus} lead(s) found — stopping.`
                  );
                }
              }
            } else {
              rawResults.push(store);
              jobManager.addResult(jobId, store);
              liveSaveStore();
            }
          }
        } catch (err) {
          logger.warn(`[job ${jobId}] Failed to scrape ${url}: ${err.message}`);
        } finally {
          const current = jobManager.getJob(jobId);
          jobManager.updateProgress(jobId, {
            storesProcessed: (current?.progress.storesProcessed || 0) + 1,
          });
          if (urlToZips) {
            (urlToZips.get(url) || new Set()).forEach((z) => {
              if (zipState[z]) zipState[z].processed = (zipState[z].processed || 0) + 1;
            });
            // Throttled live save (every ~5s) — the final save below is exact.
            if (Date.now() - lastZipSave > 5000) {
              lastZipSave = Date.now();
              leadPersistenceService.saveZipResults(jobId, zipState);
            }
          }
        }
        return null;
      });

    await processWithWorkerPool(allCandidateUrls, config.globalStoreConcurrency, scrapeOneUrl);

    logJobMemory(jobId, 'after store scraping');
    if (urlToZips) await leadPersistenceService.saveZipResults(jobId, zipState);

    // Dedupe + authenticity-clean the results regardless of whether the job
    // finished normally or was cancelled mid-run — a cancelled job still
    // keeps whatever it found, and those results deserve the same cleanup
    // (and the same stats reconciliation below) as a completed one.
    const wasCancelled = jobManager.getJob(jobId)?.cancelled;

    const { unique, duplicatesRemoved } = dedupeStores(rawResults);
    const { stores: authenticAll, phonesFlagged, emailsFlagged } = filterAuthenticContacts(
      unique,
      config.sharedContactMinDomains
    );

    // Custom Query lead type: the authenticity pass above can clear a shared
    // phone/email, so re-check each lead against the chosen section, put the
    // focus field first (e.g. phone+email before phone-only for calling) and
    // never return more than the requested number. Other jobs: unchanged.
    let authentic = authenticAll;
    let focusRemoved = 0;
    if (job.targetLeads) {
      const focused = sortByFocus(
        authenticAll.filter((s) => qualifiesForFocus(s, job.leadFocus)),
        job.leadFocus
      ).slice(0, job.targetLeads);
      focusRemoved = authenticAll.length - focused.length;
      authentic = focused;
    }

    // Every store found during scraping was already counted live via
    // jobManager.addResult() -> statsService.recordLeadFound() the moment
    // it was scraped, so the "Leads found" dashboard updates in real time
    // while a search runs. Now that duplicates have been removed, correct
    // the lifetime counters down by exactly how many were dropped, so the
    // dashboard total always matches what's actually in the results
    // table/export once a search settles.
    if (duplicatesRemoved > 0) {
      statsService.adjustLeads(job.source, -duplicatesRemoved);
    }
    if (focusRemoved > 0) {
      statsService.adjustLeads(job.source, -focusRemoved);
    }

    const finalStatus = wasCancelled ? 'cancelled' : 'completed';

    jobManager.updateJob(jobId, { status: finalStatus });
    // BUG FIX: updateJob() above only ever persists job META — it
    // deliberately strips `results` before writing to Redis/disk (results
    // are persisted separately, incrementally, via addResult() during
    // scraping — see jobManager.js). That incremental persistence is the
    // RAW, pre-dedupe list (every candidate page/ZIP hit for a store, not
    // just one row per store). getFreshJob() — used by every read path,
    // including the .xlsx export — prefers that persisted copy over the
    // in-memory one whenever Redis is configured, so without this call the
    // deduped `authentic` list computed just above never actually reached
    // exports/live results; only the raw, duplicate-filled list did. This
    // OVERWRITES the persisted results with the final deduped list, and
    // updates job.results in memory too (replacing what updateJob() used to
    // do by passing `results` in its patch).
    await jobManager.persistFinalResults(jobId, authentic);
    jobManager.updateProgress(jobId, {
      duplicatesRemoved,
      currentStoreUrl: null,
    });

    // Persist the FINAL (deduped + authenticity-filtered) leads to Postgres
    // for the Progress Report — exactly what the results table/export
    // shows, so there's no double-counting from duplicates dropped above.
    // No-op for guest jobs (job.userId is null).
    await leadPersistenceService.finalizeJobResults(job, authentic, { status: finalStatus });

    // NOTE: no end-of-job "write everything" Sheets call here anymore.
    // Every store was already appended live (sheetsService.appendLead(),
    // via liveSaveStore() above) the moment it was scraped, right under
    // the writeSearchHeader() banner written at the start of this job — so
    // re-writing the whole final result set here would just duplicate
    // every row a second time in the Sheet. If you want a distinct
    // "search completed" marker row in the Sheet going forward, that would
    // need a small new sheetsService function — writeFinalResults() (the
    // old batch-write one) is intentionally left unused/unwired now rather
    // than called here.

    logger.info(
      `[job ${jobId}] ${wasCancelled ? 'Cancelled (partial results kept)' : 'Completed'}. ${authentic.length} unique ` +
        `stores found (${duplicatesRemoved} duplicates removed, ${phonesFlagged} repeated phone(s) and ` +
        `${emailsFlagged} repeated email(s) cleared as inauthentic).`
    );
    logJobMemory(jobId, 'job end');
  } catch (err) {
    logger.error(`[job ${jobId}] Fatal error: ${err.message}`);
    jobManager.updateJob(jobId, { status: 'failed', error: err.message });
    await leadPersistenceService.finalizeJobStatus(job, { status: 'failed', error: err.message });
    logJobMemory(jobId, 'job end (failed)');
  }
}

export default { runScrapeJob };