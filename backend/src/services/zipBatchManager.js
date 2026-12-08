// Orchestrates the DISCOVERY (search) stage across multiple ZIP codes.
//
// This is purely an orchestration layer on top of the existing search
// providers — it does NOT touch Shopify verification, phone/email
// extraction, retries, or the store-level rate limiting/concurrency in
// storeScraper.js. Each ZIP becomes its own search scope (its own query),
// run with a small, configurable concurrency (default 3) so 10 ZIP codes
// never turn into 10x the request burst. Results from every ZIP are merged
// here; global normalized-domain dedupe still happens later, after the
// stores themselves are scraped (see dedupe.js / scrapeOrchestrator.js) —
// this module only tracks which ZIP(s) *discovered* which candidate URL.
//
// Only used when a job has a non-empty `zipCodes[]`. A job with none of
// those (the normal case) never goes through this file at all — see
// runGoogleSearch/runCatalogSearch in scrapeOrchestrator.js.

import pLimit from 'p-limit';
import config from '../config.js';
import logger from '../utils/logger.js';
import { buildQuery, fetchSearchResults } from './searchService.js';
import { fetchCatalogResults } from './shopifyCatalogService.js';
import { CALLING_CODE_TO_ISO2 } from '../utils/callingCodeToIso2.js';

/**
 * @param {string} jobId
 * @param {object} job - the job record (countryCode, countryName, productType, source, maxPages, zipCodes)
 * @param {object} callbacks
 *   onZipStatus(zip, status, extra) - status: 'waiting'|'running'|'completed'|'failed'
 *   onAggregateProgress({ totalUrlsFound }) - called as new URLs accumulate, for the existing progress bar
 *   isCancelled() -> boolean
 * @returns {Promise<{ urls: string[], urlToZips: Map<string,Set<string>>, noProviderConfigured: boolean, failed: boolean, providerErrors: object, zipResults: Record<string, {status:string, leads:number, error?:string}> }>}
 */
export async function runZipBatchSearch(jobId, job, callbacks = {}) {
  const { onZipStatus = () => {}, onAggregateProgress = () => {}, isCancelled = () => false } = callbacks;

  const zipCodes = job.zipCodes || [];
  const limit = pLimit(Math.max(1, config.zipConcurrency));

  const mergedUrls = new Set();
  const urlToZips = new Map(); // normalized url (as returned by provider) -> Set(zip)
  const zipResults = {};
  const providerErrors = {};
  let anyProviderConfigured = false;
  let sawHardFailure = false;

  zipCodes.forEach((zip) => {
    zipResults[zip] = { status: 'waiting', leads: 0 };
  });
  onZipStatus(null, 'init', { zipResults });

  const runOneZip = (zip) =>
    limit(async () => {
      if (isCancelled()) {
        zipResults[zip] = { status: 'skipped', leads: 0 };
        onZipStatus(zip, 'skipped', {});
        return;
      }

      zipResults[zip] = { status: 'running', leads: 0 };
      onZipStatus(zip, 'running', {});

      try {
        let result;
        if (job.source === 'shopify_catalog') {
          const iso2 = CALLING_CODE_TO_ISO2[job.countryCode];
          const catalogCountries = iso2 ? [iso2] : [];
          result = await fetchCatalogResults(
            job.productType,
            catalogCountries,
            zip,
            () => {},
            isCancelled
          );
        } else {
          const query = buildQuery(job.countryCode, job.countryName, zip, job.productType, job.customQuery, job.rawQuery, true);
          const pageLimit = job.maxPages || config.autoPaginationSafetyCeiling;
          logger.info(`[job ${jobId}] [zip ${zip}] search query: ${query}`);
          result = await fetchSearchResults(query, pageLimit, () => {}, isCancelled, job.countryCode);
        }

        if (result.noProviderConfigured) {
          zipResults[zip] = { status: 'failed', leads: 0, error: 'No search provider configured.' };
          onZipStatus(zip, 'failed', { error: 'No search provider configured.' });
          return;
        }

        anyProviderConfigured = true;

        if (result.failed) {
          const reason =
            result.providerErrors?.serper ||
            result.providerErrors?.google ||
            result.providerErrors?.bing ||
            result.providerErrors?.shopify;
          zipResults[zip] = { status: 'failed', leads: 0, error: reason || 'Search failed.' };
          onZipStatus(zip, 'failed', { error: reason });
          Object.assign(providerErrors, result.providerErrors);
          return;
        }

        for (const url of result.urls) {
          if (!urlToZips.has(url)) urlToZips.set(url, new Set());
          urlToZips.get(url).add(zip);
          mergedUrls.add(url);
        }

        zipResults[zip] = { status: 'completed', leads: result.urls.length };
        onZipStatus(zip, 'completed', { leads: result.urls.length });
        onAggregateProgress({ totalUrlsFound: mergedUrls.size });
      } catch (err) {
        sawHardFailure = true;
        logger.warn(`[job ${jobId}] [zip ${zip}] search errored: ${err.message}`);
        zipResults[zip] = { status: 'failed', leads: 0, error: err.message };
        onZipStatus(zip, 'failed', { error: err.message });
      }
    });

  await Promise.all(zipCodes.map(runOneZip));

  const allFailed = zipCodes.length > 0 && zipCodes.every((z) => zipResults[z].status === 'failed');

  return {
    urls: Array.from(mergedUrls),
    urlToZips,
    noProviderConfigured: !anyProviderConfigured && !sawHardFailure,
    failed: allFailed,
    providerErrors,
    zipResults,
  };
}

export default { runZipBatchSearch };