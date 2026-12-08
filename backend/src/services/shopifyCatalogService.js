
import axios from 'axios';
import config from '../config.js';
import logger from '../utils/logger.js';
import { sleep } from '../utils/retry.js';
import { getShopifyToken } from './shopifyAuthService.js';

/**
 * Builds a search_catalog JSON-RPC payload.
 * countryCodes = array of ISO-2 merchant-origin countries to include in
 * `ships_from` (PDF section 11/13). Comes from whatever country the user
 * picked on the Country dropdown (see scrapeOrchestrator.js, which maps the
 * calling code to ISO-2 via callingCodeToIso2.js). Empty array = no country
 * filter (searches all countries).
 * cursor = null on the first page, then the "next" cursor from the previous
 * response for subsequent pages.
 */
function buildCatalogPayload({ query, countryCodes, cursor }) {
  const hasCountries = Array.isArray(countryCodes) && countryCodes.length > 0;

  const catalog = {
    query,
    filters: {
      available: true,
      ...(hasCountries ? { ships_from: countryCodes.map((c) => ({ country: c })) } : {}),
    },
    pagination: {
      limit: config.shopifyCatalogPageSize,
      ...(cursor ? { cursor } : {}),
    },
  };

  return {
    jsonrpc: '2.0',
    method: 'tools/call',
    id: Date.now(),
    params: {
      name: 'search_catalog',
      arguments: {
        meta: {
          'ucp-agent': { profile: config.shopifyAgentProfile },
        },
        catalog,
      },
    },
  };
}

/**
 * One page of search_catalog. Returns { storeUrls, nextCursor }.
 * storeUrls are deduped WITHIN this page only — cross-page/cross-query dedupe
 * happens in fetchCatalogResults() below via a shared Set, same pattern as
 * searchService.js.
 */
async function fetchCatalogPage(query, countryCodes, cursor, token) {
  const payload = buildCatalogPayload({ query, countryCodes, cursor });

  // DEBUG: log the exact outgoing payload so we can see what's being sent
  // when Shopify rejects a request with 422. Only prints in non-production
  // (see logger.js) — safe to leave in.
  logger.debug(`Shopify Catalog request payload for "${query}": ${JSON.stringify(payload)}`);

  const { data } = await axios.post(config.shopifyCatalogEndpoint, payload, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    timeout: config.requestTimeoutMs,
  });
    logger.debug(`Shopify Catalog RAW response for "${query}": ${JSON.stringify(data)}`);

  // Shopify's MCP tool response nests the actual catalog payload under
  // result.content (JSON-RPC tool-call convention). Be defensive since the
  // exact shape can shift between UCP versions.
  const result = data?.result ?? data;
  const structured = result?.structuredContent ?? result;
  const products =
    structured?.products ||
    result?.products ||
    result?.content?.products ||
    result?.catalog?.products ||
    [];

  const storeUrls = new Set();
  for (const product of products) {
    const variants = product.variants || [];
    for (const variant of variants) {
      let url = null;

      // IMPORTANT: always normalize to the store's ROOT domain (origin),
      // never a deep page. seller.url from the catalog API frequently
      // points at the exact PRODUCT page that matched the search (e.g.
      // ".../products/bassano-parquet-easy-bp-easy-ten-..."), not the
      // store's homepage. Treating that deep URL as "the store" makes
      // storeScraper.js later extract the store name/phone from a
      // product page's <title>/body instead of the real homepage —
      // pulling in product dimensions/SKU text as if it were the
      // business's name/contact info. seller.domain is already just a
      // bare hostname (safe to use directly); seller.url must be
      // stripped down to its origin the same way variant.url/product.url
      // already are below.
      const seller = variant.seller || product.seller;
      if (seller) {
        if (seller.domain) {
          url = `https://${seller.domain}`;
        } else if (seller.url) {
          try {
            url = new URL(seller.url).origin;
          } catch {
            // ignore malformed seller URL
          }
        }
      }

      if (!url && variant.url) {
        try {
          url = new URL(variant.url).origin;
        } catch {
          // ignore malformed URLs
        }
      }
      if (!url && product.url) {
        try {
          url = new URL(product.url).origin;
        } catch {
          // ignore malformed URLs
        }
      }

      if (url) storeUrls.add(url);
    }
  }

  const nextCursor =
    structured?.pagination?.cursor ||
    structured?.pagination?.next_cursor ||
    result?.pagination?.next_cursor ||
    result?.pagination?.cursor ||
    result?.next_cursor ||
    null;

  return { storeUrls: Array.from(storeUrls), nextCursor };
}

/**
 * Paginates ONE query up to Shopify's documented 1000-result depth
 * (20 pages x 50), or until there's no next_cursor, or the caller cancels.
 */
async function fetchCatalogQueryAllPages(query, countryCodes, isCancelled, onPage) {
  const collected = new Set();
  let cursor = null;
  const maxPages = Math.ceil(config.shopifyCatalogMaxResultsPerQuery / config.shopifyCatalogPageSize);

  for (let page = 0; page < maxPages; page++) {
    if (isCancelled()) break;
    const token = await getShopifyToken();
    try {
      const { storeUrls, nextCursor } = await fetchCatalogPage(query, countryCodes, cursor, token);
      storeUrls.forEach((u) => collected.add(u));
      if (onPage) onPage(page + 1, collected.size);
      if (!nextCursor || storeUrls.length === 0) break;
      cursor = nextCursor;
      await sleep(150);
    } catch (err) {
      const status = err.response?.status;
      // DEBUG: surface the actual response body from Shopify, not just the
      // status code — this is what tells us WHY a request was rejected
      // (invalid credentials, bad payload shape, version mismatch, etc.)
      // instead of just THAT it was rejected.
      const body = err.response?.data
        ? (typeof err.response.data === 'string' ? err.response.data : JSON.stringify(err.response.data))
        : null;
      logger.warn(
        `Shopify Catalog request failed (query "${query}", page ${page + 1}, status ${status}): ${err.message}` +
          (body ? ` | response body: ${body}` : ' | (no response body)')
      );
      break;
    }
  }

  return Array.from(collected);
}

/**
 * Builds the widened set of search windows for a product type — mirrors the
 * PDF's "large-run strategy" (section 14): a single query maxes out at 1000
 * results, so bigger lead targets need several product/location windows.
 */
export function buildCatalogQueryWindows(productType, town) {
  const base = productType.trim();
  const windows = [base];
  if (town) windows.push(`${base} ${town}`);
  windows.push(`${base} shop`, `${base} store`, `${base} boutique`, `${base} brand`);
  return windows;
}

/**
 * Public entry point — same shape/contract as searchService.fetchSearchResults()
 * so scrapeOrchestrator.js can call either one interchangeably.
 *
 * @param {string} productType - Shopify niche the user picked, e.g. "Skincare"
 * @param {string[]|string} countryCodes - ISO-2 country code(s), e.g. ['US','GB']
 * @param {string} town - optional, used to build one extra query window
 * @param {Function} onPageScraped - callback(pageIndex, totalUrls)
 * @param {Function} isCancelled - () => boolean
 */
export async function fetchCatalogResults(productType, countryCodes, town, onPageScraped, isCancelled = () => false) {
  if (!config.shopifyClientId || !config.shopifyClientSecret) {
    return { urls: [], noProviderConfigured: true, failed: false, providerErrors: {} };
  }

  const codes = Array.isArray(countryCodes) ? countryCodes : countryCodes ? [countryCodes] : [];

  const urls = new Set();
  const windows = buildCatalogQueryWindows(productType, town);
  let pageIndex = 0;
  const providerErrors = {};

  for (const query of windows) {
    if (isCancelled()) break;
    try {
      const found = await fetchCatalogQueryAllPages(query, codes, isCancelled, (page, total) => {
        pageIndex++;
        if (onPageScraped) onPageScraped(pageIndex, urls.size + total);
      });
      found.forEach((u) => urls.add(u));
      logger.info(`Shopify Catalog window "${query}": ${found.length} seller URLs (total unique so far: ${urls.size})`);
    } catch (err) {
      logger.warn(`Shopify Catalog window "${query}" failed: ${err.message}`);
      providerErrors.shopify = err.message;
    }
  }

  return {
    urls: Array.from(urls),
    noProviderConfigured: false,
    failed: urls.size === 0 && !!providerErrors.shopify,
    providerErrors,
  };
}

export default { fetchCatalogResults, buildCatalogQueryWindows };