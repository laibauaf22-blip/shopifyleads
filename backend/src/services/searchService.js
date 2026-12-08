import axios from 'axios';
import config from '../config.js';
import logger from '../utils/logger.js';
import { sleep } from '../utils/retry.js';
import serperKeyManager from './serperKeyManager.js';

const EXCLUDED_DOMAINS = [
  'google.com',
  'google.',
  'bing.com',
  'youtube.com',
  'facebook.com',
  'instagram.com',
  'twitter.com',
  'x.com',
  'linkedin.com',
  'pinterest.com',
  'wikipedia.org',
  'support.google.com',
  'maps.google.com',
  'shopify.com', // exclude Shopify's own marketing pages, we want merchant stores
  'apps.shopify.com',
  // Business directory / listing / review-aggregator sites. Relevant mainly
  // to Custom Query jobs (source: "custom_query" — no Shopify-only filter,
  // so Google can surface any of these), but harmless to exclude for every
  // source: none of them are ever the business's own website, so the
  // phone/email extraction pipeline in storeScraper.js (footer/header/
  // contact-page/linked-Facebook-page) has nothing real to find there —
  // these pages just come back as "Not found" rows without adding a real
  // lead, wasting a scrape slot that could've gone to an actual result.
  'mapquest.com',
  'yelp.com',
  'yellowpages.com',
  'whitepages.com',
  'tripadvisor.com',
  'angi.com',
  'angieslist.com',
  'thumbtack.com',
  'bbb.org',
  'trustpilot.com',
  'glassdoor.com',
  'indeed.com',
  'foursquare.com',
  'manta.com',
  'chamberofcommerce.com',
  'superpages.com',
  'local.com',
  'yellowbook.com',
  'cylex.com',
  'cylex-uk.co.uk',
  'brownbook.net',
  'hotfrog.com',
  'nicelocal.com',
  'findglocal.com',
  'opencorporates.com',
  'zoominfo.com',
  'crunchbase.com',
  'nextdoor.com',
  'reddit.com',
  'yalwa.com',
  'n49.com',
  '192.com',
  'scoot.co.uk',
  'freeindex.co.uk',
  'tupalo.com',
];

function isExcluded(url) {
  try {
    const { hostname } = new URL(url);
    return EXCLUDED_DOMAINS.some((d) => hostname.includes(d));
  } catch {
    return true;
  }
}

/**
 * ccTLD suffixes that are unambiguously tied to ONE specific country other
 * than the one being searched. Keyed by calling-code DIGITS (e.g. "44" for
 * the UK, "1" for the US/Canada/NANP).
 *
 * WHY THIS EXISTS: buildQuery() intentionally does NOT quote the country
 * name as a strict phrase (see the big comment above it), and the town name
 * alone (e.g. "Harlow") is often also a common product/collection name used
 * by stores with nothing to do with that town. Search providers therefore
 * return a real mix of genuinely-local stores AND stores from completely
 * different countries that merely happen to sell a product called "Harlow"
 * (or whatever the town is). Those wrong-country candidates then get
 * scraped for nothing — and, since their phone numbers naturally don't
 * match the requested country's calling code, they show up as confusing
 * "Not found" phone rows even though the store's own number is sitting
 * right there on the page, just for the wrong country.
 *
 * This filter removes candidates whose domain ends in a ccTLD that belongs
 * to a DIFFERENT, specific country before they're ever fetched/scraped.
 *
 * IMPORTANT — what this does NOT do, so accuracy of kept results is
 * unaffected:
 *   - It is NOT a positive allowlist. Generic/international TLDs used by
 *     stores from every country (.com, .shop, .store, .co, .net, .io, ...)
 *     are never touched — a genuine UK store on a ".com" domain is kept
 *     exactly as before.
 *   - It never touches phone/email extraction or validation in
 *     extractors.js. Every number/email that's still reported for a kept
 *     store goes through the exact same libphonenumber/regex validation as
 *     before, so this cannot cause a wrong number to be reported — it can
 *     only prevent an obviously-wrong-country store from being scraped and
 *     shown with "Not found" contact fields in the first place.
 *   - A calling code with no entry here (any country not in this curated
 *     list) is simply not filtered at all — nothing changes for it.
 */
const FOREIGN_TLD_EXCLUSIONS = {
  // Target: United Kingdom (+44)
  '44': [
    '.com.au', '.co.za', '.co.nz', '.ca', '.com.br', '.co.in', '.in',
    '.de', '.fr', '.it', '.es', '.nl', '.pl', '.se', '.dk', '.no', '.fi',
    '.jp', '.cn', '.ae', '.sg', '.mx', '.com.mx', '.co.kr', '.ru', '.ie',
  ],
  // Target: United States (+1) — deliberately does NOT exclude .ca, since
  // +1 itself is shared by the US/Canada/NANP.
  '1': [
    '.co.uk', '.com.au', '.co.za', '.co.nz', '.com.br', '.co.in', '.in',
    '.de', '.fr', '.it', '.es', '.nl', '.pl', '.se', '.dk', '.no', '.fi',
    '.jp', '.cn', '.ae', '.sg', '.co.kr', '.ru', '.ie',
  ],
};

function isForeignDomain(url, countryCodeInput) {
  if (!countryCodeInput) return false;
  const digits = String(countryCodeInput).replace(/[^\d]/g, '');
  const exclusions = FOREIGN_TLD_EXCLUSIONS[digits];
  if (!exclusions || exclusions.length === 0) return false;
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return exclusions.some((tld) => hostname.endsWith(tld));
  } catch {
    return false;
  }
}

function normalizeUrl(url) {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.hostname}${u.pathname === '/' ? '' : u.pathname}`.replace(/\/$/, '') || `${u.protocol}//${u.hostname}`;
  } catch {
    return url;
  }
}

/**
 * Builds the search query.
 *
 * VOLUME/ACCURACY REBALANCE (town was previously a required quoted phrase):
 * an earlier revision forced `town` into the primary query as a strict
 * quoted phrase (`"Brooklyn"`, `"Oshawa"`, etc.) alongside niche and
 * "powered by shopify". That made every one of those 3-4 quoted phrases a
 * hard AND-requirement Google/Serper must find verbatim on the SAME
 * indexed page — which collapsed real-world result counts to near-zero for
 * anything but the largest cities, since most store pages never contain a
 * literal town name (address/footer text usually isn't indexed the way
 * body copy is). Town is now UNQUOTED, exactly like countryName below: a
 * relevance signal that nudges results toward that area without excluding
 * every store whose page just doesn't happen to print the town name
 * verbatim. This restores the old, broad "vast majority of candidate URLs"
 * volume while still weighting results toward the requested town — the
 * "broad first, town as a secondary signal" behavior, not a hard filter.
 * Downstream, isForeignDomain() (see FOREIGN_TLD_EXCLUSIONS above) still
 * drops obviously-wrong-country domains regardless of town matching, so
 * unquoting town does not reopen results to the wrong country.
 *
 * Note: the country CODE is intentionally NOT included as a quoted phrase —
 * real store pages almost never contain the literal text "+1"/"+44"/etc, so
 * quoting it caused near-zero results. The country code is instead used
 * later to filter/validate extracted phone numbers per-store.
 *
 * The country NAME, however, is a normal word stores actually use (in
 * shipping info, "based in X", regional taglines, etc.), so it's included
 * unquoted to nudge results toward that region without over-constraining
 * them the way a strict quoted phrase would.
 *
 * NICHE remains quoted — unlike town, it's the one term we still want as a
 * hard requirement (a specific enough phrase, e.g. "Skincare", "Pet
 * Supplies", that quoting scopes results toward stores actually selling in
 * that category), since dropping it would let totally unrelated stores
 * through.
 *
 * CUSTOM QUERY MODE (`customQuery` param — Custom Query page, source:
 * "custom_query"): this is the one case where the caller does NOT want
 * results narrowed to Shopify stores at all — they've typed their own
 * search term (e.g. "dentist", "law firm") and want whatever Google/Serper
 * actually returns for it. So when `customQuery` is provided, the
 * `"powered by shopify"` phrase and `niche` are skipped entirely — only
 * country + the user's own query + town are combined. `customQuery` is
 * left unquoted (like countryName) rather than forced into a quoted phrase,
 * since it may be several words (e.g. "dentist near downtown") and quoting
 * the whole thing would over-constrain it. `town` here is unquoted for the
 * same volume/accuracy-rebalance reason as the primary query above.
 * Downstream, storeScraper.js's isShopifyStore() gate is likewise skipped
 * for these jobs — see that file for the flag.
 */
export function buildQuery(countryCode, countryName, town, niche, customQuery, rawQuery, isZipBatch) {
  // rawQuery = the full query text the user typed/edited themselves in the
  // "Search query" box (frontend SearchForm). When present it REPLACES the
  // auto-built query completely. `{ZIP}` inside it is swapped for the
  // current ZIP/town (each ZIP-batch search gets its own value). In a ZIP
  // batch where the user removed `{ZIP}`, the ZIP is appended so every
  // search in the batch doesn't become an identical query.
  if (rawQuery) {
    const hasToken = /\{ZIP\}/i.test(rawQuery);
    let q = rawQuery.replace(/\{ZIP\}/gi, town || '');
    if (!hasToken && isZipBatch && town) q = `${q} ${town}`;
    return q.replace(/\s+/g, ' ').trim();
  }
  if (customQuery) {
    const parts = [countryName, customQuery, town].filter(Boolean);
    return parts.join(' ');
  }
  const parts = [
    countryName,
    '"powered by shopify"',
    niche && `"${niche}"`,
    town,
  ].filter(Boolean);
  return parts.join(' ');
}

/**
 * Google Programmable Search Engine (Custom Search JSON API).
 * Docs: https://developers.google.com/custom-search/v1/overview
 * Free tier: 100 queries/day. Each call returns up to 10 results;
 * `start` is 1-indexed and capped at 91 by the API (max 10 pages).
 */
async function fetchGooglePage(query, startIndex) {
  const { data } = await axios.get('https://www.googleapis.com/customsearch/v1', {
    params: {
      key: config.googleApiKey,
      cx: config.googleCseId,
      q: query,
      start: startIndex, // 1, 11, 21, ...
      num: 10,
    },
    timeout: config.requestTimeoutMs,
  });
  const items = data.items || [];
  return items.map((item) => item.link).filter(Boolean);
}

/**
 * Serper.dev — a commercial Google-results API. Simplest provider to set up
 * (email signup only, no cloud billing account or Azure needed).
 * Docs: https://serper.dev/playground
 * Free trial: 2500 queries, no card required.
 */
async function fetchSerperPage(query, pageNum, apiKey) {
  const { data } = await axios.post(
    'https://google.serper.dev/search',
    { q: query, page: pageNum, num: 10 },
    {
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      timeout: config.requestTimeoutMs,
    }
  );
  const items = data.organic || [];
  return items.map((item) => item.link).filter(Boolean);
}

/**
 * Fetches one Serper results page using whichever key is currently
 * "active" (see serperKeyManager.js), automatically rotating to the next
 * configured key and retrying the SAME page if the active key comes back
 * with a quota/auth-style error — so a key crossing its limit mid-search
 * never costs a lost page, it just moves on to the next key.
 *
 * Resolves to:
 *   { urls, keyIndex, keyTotal }  on success
 *   { exhausted: true }           if every configured key is used up
 * Rejects with the original error for any non-quota failure (network
 * error, bad request, etc.) — same as before, handled by the caller.
 */
async function fetchSerperPageRotating(query, pageNum) {
  const totalKeys = serperKeyManager.keyCount();
  for (let attempt = 0; attempt <= totalKeys; attempt++) {
    const active = await serperKeyManager.getActiveKey();
    if (!active) return { exhausted: true };
    try {
      const urls = await fetchSerperPage(query, pageNum, active.key);
      await serperKeyManager.recordUsage(active.index);
      return { urls, keyIndex: active.index, keyTotal: active.total };
    } catch (err) {
      if (serperKeyManager.isQuotaError(err)) {
        logger.warn(
          `Serper key #${active.index + 1}/${active.total} looks exhausted ` +
            `(status ${err.response?.status}) — rotating to the next key.`
        );
        await serperKeyManager.recordFailure(active.index);
        continue; // retry the SAME page against the next key
      }
      throw err; // real error — let the caller's existing handling deal with it
    }
  }
  return { exhausted: true };
}

/**
 * Bing Web Search API (Azure Cognitive Services).
 * Docs: https://learn.microsoft.com/en-us/bing/search-apis/bing-web-search/reference/endpoints
 * Used as a fallback when the Google CSE daily quota is exhausted or a key isn't configured.
 */
async function fetchBingPage(query, offset) {
  const { data } = await axios.get('https://api.bing.microsoft.com/v7.0/search', {
    headers: { 'Ocp-Apim-Subscription-Key': config.bingApiKey },
    params: {
      q: query,
      count: 10,
      offset,
      mkt: 'en-US',
    },
    timeout: config.requestTimeoutMs,
  });
  const items = (data.webPages && data.webPages.value) || [];
  return items.map((item) => item.url).filter(Boolean);
}

/**
 * Fetches search results for a query across both configured providers.
 * Google Custom Search runs first (if configured); if it's not configured,
 * errors out (e.g. daily quota exceeded), or simply returns fewer results
 * than requested, Bing Web Search fills in the rest (if configured).
 *
 * Returns a de-duplicated list of external result URLs (candidate Shopify stores).
 *
 * @param {string} query
 * @param {number} maxPages - max pages of 10 results to request per provider
 * @param {Function} onPageScraped - callback(pageIndex, urlsFoundSoFar) for progress reporting
 * @param {Function} isCancelled - () => boolean, checked between pages to allow early abort
 * @param {string} [countryCodeInput] - the calling code the job was searched
 *   for, e.g. "+44". Used ONLY to drop candidate URLs on an obviously
 *   wrong-country domain (see FOREIGN_TLD_EXCLUSIONS above) before they're
 *   ever scraped. Optional — pass nothing to keep the old, unfiltered
 *   behavior.
 */
export async function fetchSearchResults(
  query,
  maxPages,
  onPageScraped,
  isCancelled = () => false,
  countryCodeInput = null
) {
  const urls = new Set();
  const providerErrors = {};
  let pageIndex = 0;
  let foreignDomainsSkipped = 0;

  const addUrls = (rawUrls) => {
    let added = 0;
    for (const url of rawUrls) {
      if (isExcluded(url)) continue;
      if (isForeignDomain(url, countryCodeInput)) {
        foreignDomainsSkipped++;
        continue;
      }
      const normalized = normalizeUrl(url);
      if (!urls.has(normalized)) {
        urls.add(normalized);
        added++;
      }
    }
    return added;
  };

  // --- Serper.dev (easiest setup — recommended primary) ---
  // Rotates across every key in config.serperApiKeys (SERPER_API_KEYS —
  // any number of keys) via serperKeyManager.js. Behavior for a caller of
  // this loop is unchanged whether 1 key or 10 are configured.
  if (serperKeyManager.hasAnyKey()) {
    for (let i = 0; i < maxPages; i++) {
      if (isCancelled()) break;
      const pageNum = i + 1; // 1-indexed
      try {
        const result = await fetchSerperPageRotating(query, pageNum);
        if (result.exhausted) {
          logger.warn('All configured Serper keys are exhausted — stopping Serper for this search, falling back to other providers.');
          providerErrors.serper = 'all configured Serper keys exhausted';
          break;
        }
        pageIndex++;
        const added = addUrls(result.urls);
        logger.info(
          `Serper page ${pageNum} (key #${result.keyIndex + 1}/${result.keyTotal}): ` +
            `found ${added} new candidate URLs (total ${urls.size})`
        );
        if (onPageScraped) onPageScraped(pageIndex, urls.size);
        if (result.urls.length === 0) break;
        await sleep(150);
      } catch (err) {
        const status = err.response?.status;
        logger.warn(`Serper request failed (page ${pageNum}, status ${status}): ${err.message}`);
        providerErrors.serper = err.message;
        break;
      }
    }
  } else {
    logger.info('Serper not configured (SERPER_API_KEYS / SERPER_API_KEY missing) — skipping.');
  }

  // --- Google Custom Search (only works if this engine still has
  //     "Search the entire web" enabled — new engines created after
  //     Jan 20, 2026 can no longer turn this on) ---
  if ((urls.size < maxPages * 10) && config.googleApiKey && config.googleCseId) {
    for (let i = 0; i < maxPages && i < 10; i++) {
      if (isCancelled()) break;
      const startIndex = i * 10 + 1;
      try {
        const pageUrls = await fetchGooglePage(query, startIndex);
        pageIndex++;
        const added = addUrls(pageUrls);
        logger.info(`Google CSE page ${i + 1}: found ${added} new candidate URLs (total ${urls.size})`);
        if (onPageScraped) onPageScraped(pageIndex, urls.size);
        if (pageUrls.length === 0) break;
        await sleep(150);
      } catch (err) {
        const status = err.response?.status;
        logger.warn(`Google CSE request failed (page ${i + 1}, status ${status}): ${err.message}`);
        providerErrors.google = err.message;
        break; // stop paginating Google, fall through to Bing
      }
    }
  } else {
    logger.info('Google CSE not configured (GOOGLE_API_KEY / GOOGLE_CSE_ID missing) — skipping.');
  }

  // --- Bing Web Search (fallback / supplement) ---
  const wantMore = urls.size < maxPages * 10;
  if (wantMore && config.bingApiKey) {
    for (let i = 0; i < maxPages; i++) {
      if (isCancelled()) break;
      const offset = i * 10;
      try {
        const pageUrls = await fetchBingPage(query, offset);
        pageIndex++;
        const added = addUrls(pageUrls);
        logger.info(`Bing page ${i + 1}: found ${added} new candidate URLs (total ${urls.size})`);
        if (onPageScraped) onPageScraped(pageIndex, urls.size);
        if (pageUrls.length === 0) break;
        await sleep(150);
      } catch (err) {
        const status = err.response?.status;
        logger.warn(`Bing request failed (page ${i + 1}, status ${status}): ${err.message}`);
        providerErrors.bing = err.message;
        break;
      }
    }
  } else if (wantMore) {
    logger.info('Bing API not configured (BING_API_KEY missing) — skipping.');
  }

  const anyProviderConfigured = !!(
    serperKeyManager.hasAnyKey() ||
    (config.googleApiKey && config.googleCseId) ||
    config.bingApiKey
  );
  const bothFailed =
    anyProviderConfigured &&
    urls.size === 0 &&
    (providerErrors.serper || providerErrors.google || providerErrors.bing || !anyProviderConfigured);

  if (foreignDomainsSkipped > 0) {
    logger.info(`Skipped ${foreignDomainsSkipped} candidate URL(s) on an obviously wrong-country domain (see FOREIGN_TLD_EXCLUSIONS).`);
  }

  return {
    urls: Array.from(urls),
    noProviderConfigured: !anyProviderConfigured,
    failed: bothFailed,
    providerErrors,
    foreignDomainsSkipped,
  };
}

export default { buildQuery, fetchSearchResults };