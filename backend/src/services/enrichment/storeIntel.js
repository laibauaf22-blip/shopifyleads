// STORE INTEL (Phase 9) — what the store runs on, sells, earns, and who decides.
//
//   1. Tech stack     detected from the homepage HTML (free, no API)
//   2. Catalog        from the store's own public /products.json (free, no API)
//   3. Traffic/revenue from Store Leads / SimilarWeb (only if a key is set)
//   4. Decision makers from Hunter.io (only if a key is set)
//
// Nothing here is guessed: tech = a known script/URL found in the page,
// catalog = the store's own numbers, traffic/contacts = a provider's answer.
// When a part cannot be found it is saved as { available:false, reason } so
// the drawer can say WHY, instead of showing a made-up value.
//
// collectStoreIntel() never throws.

import axios from 'axios';
import config, { randomUserAgent } from '../../config.js';
import logger from '../../utils/logger.js';
import { findDecisionMakers, findTraffic } from './intelProviders.js';

// ---------------------------------------------------------------------------
// 1) Tech stack
// ---------------------------------------------------------------------------

// key -> [display name, category, regex on the homepage HTML]
const APPS = {
  klaviyo: ['Klaviyo', 'Email / SMS marketing', /klaviyo\.com|klaviyo\.js|_learnq/i],
  mailchimp: ['Mailchimp', 'Email / SMS marketing', /chimpstatic\.com|list-manage\.com/i],
  omnisend: ['Omnisend', 'Email / SMS marketing', /omnisnippet|omnisend\.com/i],
  privy: ['Privy', 'Email / SMS marketing', /privy\.com|privy-widget/i],
  postscript: ['Postscript', 'Email / SMS marketing', /postscript\.io/i],
  attentive: ['Attentive', 'Email / SMS marketing', /attn\.tv|attentivemobile|attentive\.com/i],
  drip: ['Drip', 'Email / SMS marketing', /getdrip\.com/i],
  smsbump: ['SMSBump', 'Email / SMS marketing', /smsbump|yotpo-sms/i],

  gorgias: ['Gorgias', 'Customer support', /gorgias\.(chat|io)|gorgias-chat/i],
  zendesk: ['Zendesk', 'Customer support', /zdassets\.com|zopim/i],
  tidio: ['Tidio', 'Customer support', /tidio(chat)?\.co/i],
  intercom: ['Intercom', 'Customer support', /intercom(cdn)?\.(io|com)/i],
  reamaze: ['Re:amaze', 'Customer support', /reamaze\.(com|io)/i],
  helpscout: ['Help Scout', 'Customer support', /helpscout\.net|beacon-v2/i],
  shopifyInbox: ['Shopify Inbox', 'Customer support', /shopify-chat|shopify_chat|inbox\.shopify/i],

  judgeMe: ['Judge.me', 'Reviews', /judge\.me|judgeme/i],
  yotpo: ['Yotpo', 'Reviews', /yotpo\.com/i],
  loox: ['Loox', 'Reviews', /loox\.io/i],
  okendo: ['Okendo', 'Reviews', /okendo\.io/i],
  stamped: ['Stamped.io', 'Reviews', /stamped\.io/i],
  reviewsIo: ['Reviews.io', 'Reviews', /reviews\.io|reviews\.co\.uk/i],
  trustpilot: ['Trustpilot', 'Reviews', /trustpilot\.com/i],
  junip: ['Junip', 'Reviews', /junip\.co/i],

  recharge: ['Recharge', 'Subscriptions', /rechargeapps|rechargepayments|rechargecdn|rechargeassets|rechargeapps\.com/i],
  skio: ['Skio', 'Subscriptions', /skio\.com/i],
  appstle: ['Appstle', 'Subscriptions', /appstle/i],
  sealSubs: ['Seal Subscriptions', 'Subscriptions', /sealsubscriptions/i],
  loop: ['Loop Subscriptions', 'Subscriptions', /loopwork\.co/i],

  smile: ['Smile.io', 'Loyalty', /smile\.io|sweettooth/i],
  loyaltyLion: ['LoyaltyLion', 'Loyalty', /loyaltylion/i],
  swell: ['Yotpo Loyalty', 'Loyalty', /swellrewards/i],

  rebuy: ['Rebuy', 'Upsell / cart', /rebuyengine/i],
  reconvert: ['ReConvert', 'Upsell / cart', /reconvert/i],
  aftership: ['AfterShip', 'Shipping / returns', /aftership/i],
  returnly: ['Returnly', 'Shipping / returns', /returnly/i],

  pagefly: ['PageFly', 'Page builder', /pagefly/i],
  gempages: ['GemPages', 'Page builder', /gempages|gem-pages/i],
  shogun: ['Shogun', 'Page builder', /shogun(frontend|\.io)?/i],

  metaPixel: ['Meta Pixel', 'Ads & analytics', /connect\.facebook\.net\/[^"']*fbevents\.js|fbq\(\s*['"]init/i],
  tiktokPixel: ['TikTok Pixel', 'Ads & analytics', /analytics\.tiktok\.com/i],
  pinterestTag: ['Pinterest Tag', 'Ads & analytics', /s\.pinimg\.com\/ct\/core\.js|pintrk\(/i],
  googleAds: ['Google Ads tag', 'Ads & analytics', /gtag\(\s*['"]config['"]\s*,\s*['"]AW-/i],
  googleAnalytics: ['Google Analytics 4', 'Ads & analytics', /googletagmanager\.com\/gtag\/js\?id=G-|gtag\(\s*['"]config['"]\s*,\s*['"]G-/i],
  googleTagManager: ['Google Tag Manager', 'Ads & analytics', /googletagmanager\.com\/gtm\.js|['"]GTM-[A-Z0-9]{4,}['"]/i],
  hotjar: ['Hotjar', 'Ads & analytics', /hotjar\.com/i],
  clarity: ['Microsoft Clarity', 'Ads & analytics', /clarity\.ms/i],

  shopPay: ['Shop Pay', 'Payments', /shop-pay|shopify-payment-button|shop_pay/i],
  klarna: ['Klarna', 'Payments', /klarna/i],
  afterpay: ['Afterpay', 'Payments', /afterpay|clearpay/i],
  sezzle: ['Sezzle', 'Payments', /sezzle/i],
};

// If the store uses X, this kind of agency can pitch them.
const AGENCY_FIT = [
  { apps: ['klaviyo'], agency: 'Email marketing agencies', why: 'Already pays for Klaviyo — wants better flows and campaigns' },
  { apps: ['recharge', 'skio', 'appstle', 'sealSubs', 'loop'], agency: 'Subscription & retention agencies', why: 'Runs a subscription product' },
  { apps: ['gorgias', 'zendesk', 'reamaze', 'helpscout'], agency: 'Customer support / CX agencies', why: 'Already pays for a support desk' },
  { apps: ['judgeMe', 'yotpo', 'loox', 'okendo', 'stamped', 'junip'], agency: 'UGC / reviews & CRO agencies', why: 'Collects product reviews' },
  { apps: ['metaPixel', 'tiktokPixel', 'googleAds', 'pinterestTag'], agency: 'Paid ads agencies', why: 'Already tracks ad platforms' },
  { apps: ['pagefly', 'gempages', 'shogun'], agency: 'CRO / landing-page agencies', why: 'Builds custom pages' },
  { apps: ['smile', 'loyaltyLion', 'swell'], agency: 'Loyalty & retention agencies', why: 'Runs a rewards program' },
];

/**
 * Finds known apps in the homepage HTML. An app that loads late (after
 * page load) can be missed, so "not found" means "not seen", not "not used".
 */
export function detectTechStack(html) {
  const text = String(html || '');
  if (!text) return null;

  const apps = [];
  const found = new Set();
  for (const [key, [name, category, re]] of Object.entries(APPS)) {
    if (re.test(text)) {
      apps.push({ key, name, category });
      found.add(key);
    }
  }

  const byCategory = {};
  for (const a of apps) (byCategory[a.category] ||= []).push(a.name);

  const hotFor = [];
  for (const rule of AGENCY_FIT) {
    const hit = rule.apps.filter((k) => found.has(k)).map((k) => APPS[k][0]);
    if (hit.length) hotFor.push({ agency: rule.agency, because: `${rule.why} (${hit.join(', ')})` });
  }

  const theme = text.match(/Shopify\.theme\s*=\s*\{[^}]*?"name"\s*:\s*"([^"]+)"/)?.[1] || null;
  const isShopify = /cdn\.shopify\.com|Shopify\.theme|myshopify\.com/i.test(text);

  return {
    available: true,
    platform: isShopify ? 'Shopify' : null,
    theme,
    apps,
    byCategory,
    hotFor,
    note: 'Detected from the homepage code. Apps that load later may not be seen.',
    detectedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 2) Catalog (Shopify public JSON)
// ---------------------------------------------------------------------------

const CATALOG_PAGE_SIZE = 250;
const CATALOG_MAX_PAGES = 4; // up to 1,000 products read
const BEST_SELLER_COUNT = 5;

async function getJson(url, params) {
  try {
    const res = await axios.get(url, {
      params,
      timeout: 12000,
      maxRedirects: 3,
      headers: { 'User-Agent': randomUserAgent(), Accept: 'application/json' },
      validateStatus: () => true,
    });
    if (res.status !== 200) return { ok: false, status: res.status };
    // A password page or a normal HTML page is not JSON.
    if (!res.data || typeof res.data !== 'object') return { ok: false, status: 'not-json' };
    return { ok: true, data: res.data };
  } catch (err) {
    return { ok: false, status: err.code || err.message };
  }
}

const minPrice = (p) => {
  const prices = (p.variants || []).map((v) => parseFloat(v.price)).filter((n) => Number.isFinite(n) && n > 0);
  return prices.length ? Math.min(...prices) : null;
};
const round2 = (n) => Math.round(n * 100) / 100;
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function topCounts(values, limit = 5) {
  const counts = new Map();
  for (const v of values) {
    const k = String(v || '').trim();
    if (k) counts.set(k, (counts.get(k) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, products]) => ({ name, products }));
}

/**
 * Reads the store's own public catalog. Returns null when it cannot be read
 * (not a Shopify store, password-protected, products hidden).
 */
export async function collectCatalog(websiteUrl) {
  let origin;
  try {
    origin = new URL(/^https?:\/\//i.test(websiteUrl) ? websiteUrl : `https://${websiteUrl}`).origin;
  } catch {
    return { available: false, reason: 'Invalid website URL' };
  }

  const products = [];
  for (let page = 1; page <= CATALOG_MAX_PAGES; page += 1) {
    const r = await getJson(`${origin}/products.json`, { limit: CATALOG_PAGE_SIZE, page });
    if (!r.ok) {
      if (page === 1) return { available: false, reason: `Product list is not public (${r.status})` };
      break;
    }
    const batch = Array.isArray(r.data.products) ? r.data.products : [];
    products.push(...batch);
    if (batch.length < CATALOG_PAGE_SIZE) break;
  }
  if (!products.length) return { available: false, reason: 'No public products found' };

  // Shopify's /meta.json carries the exact published count and currency.
  const meta = await getJson(`${origin}/meta.json`);
  const metaCount = meta.ok ? Number(meta.data.published_products_count) : NaN;
  const currency = meta.ok ? String(meta.data.currency || '').toUpperCase() || null : null;
  const capped = !Number.isFinite(metaCount) && products.length >= CATALOG_PAGE_SIZE * CATALOG_MAX_PAGES;
  const totalProducts = Number.isFinite(metaCount) && metaCount > 0 ? metaCount : products.length;

  const prices = products.map(minPrice).filter((n) => n != null);
  const onSale = products.filter((p) => (p.variants || []).some((v) => parseFloat(v.compare_at_price) > parseFloat(v.price))).length;

  // Categories by product type; fall back to the store's collections.
  let topCategories = topCounts(products.map((p) => p.product_type));
  let categoriesFrom = 'product types';
  if (!topCategories.length) {
    const col = await getJson(`${origin}/collections.json`, { limit: 250 });
    const list = col.ok && Array.isArray(col.data.collections) ? col.data.collections : [];
    topCategories = list
      .filter((c) => c.title && Number(c.products_count) > 0)
      .sort((a, b) => b.products_count - a.products_count)
      .slice(0, 5)
      .map((c) => ({ name: c.title, products: c.products_count }));
    categoriesFrom = 'collections';
  }

  // "Best-selling" = the store's own best-selling sort order, not our guess.
  let bestSellers = [];
  let bestSellingCategories = [];
  const best = await getJson(`${origin}/collections/all/products.json`, { sort_by: 'best-selling', limit: 30 });
  if (best.ok && Array.isArray(best.data.products) && best.data.products.length) {
    const list = best.data.products;
    bestSellers = list.slice(0, BEST_SELLER_COUNT).map((p) => ({
      title: String(p.title || '').slice(0, 120),
      price: minPrice(p),
      type: p.product_type || null,
      url: p.handle ? `${origin}/products/${p.handle}` : null,
    }));
    bestSellingCategories = topCounts(list.map((p) => p.product_type), 3);
  }

  // Average product price is NOT the order value. The best sellers' average
  // price is the closest honest proxy for what a typical order contains.
  const bestPrices = bestSellers.map((b) => b.price).filter((n) => n != null);
  const aov = bestPrices.length
    ? { value: round2(mean(bestPrices)), basis: 'average price of the store’s best-selling products' }
    : prices.length
      ? { value: round2(mean(prices)), basis: 'average price of all products' }
      : null;

  return {
    available: true,
    totalProducts,
    totalCapped: capped,
    productsRead: products.length,
    currency,
    avgPrice: prices.length ? round2(mean(prices)) : null,
    medianPrice: prices.length ? round2(median(prices)) : null,
    minPrice: prices.length ? round2(Math.min(...prices)) : null,
    maxPrice: prices.length ? round2(Math.max(...prices)) : null,
    onSaleCount: onSale,
    aovEstimate: aov,
    topCategories,
    categoriesFrom,
    bestSellers,
    bestSellingCategories,
    source: `${origin}/products.json`,
    fetchedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 3) Orchestrator + merge
// ---------------------------------------------------------------------------

const normName = (n) =>
  String(n || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Adds a verified work email to the owner when a provider found the same person. */
export function attachWorkEmail(owner, people) {
  if (!owner?.name || !Array.isArray(people)) return owner;
  const me = normName(owner.name);
  const match = people.find((p) => p.name && normName(p.name) === me && p.email);
  if (!match) return owner;
  return {
    ...owner,
    workEmail: match.email,
    workEmailStatus: match.emailStatus,
    workEmailSource: match.provider,
    linkedin: owner.linkedin || match.linkedin || null,
  };
}

async function safe(label, fn, fallback) {
  try {
    return await fn();
  } catch (err) {
    logger.warn(`[intel] ${label} failed: ${err.message}`);
    return fallback;
  }
}

/**
 * Collects tech stack, catalog, traffic/revenue and decision makers.
 * @param {{ lead: {website?:string, websiteDomain?:string}, signals?: object }} input
 * @returns {Promise<{ fields: {techStack, catalog, traffic, contacts}, report: object }>}
 */
export async function collectStoreIntel({ lead = {}, signals } = {}) {
  const domain = lead.websiteDomain || signals?.domain || null;
  const url = signals?.websiteUrl || lead.website;

  const techStack = signals?.techStack || { available: false, reason: 'Homepage could not be read' };

  const [catalog, trafficRaw, contactsRaw] = await Promise.all([
    config.catalogEnabled && url
      ? safe('catalog', () => collectCatalog(url), { available: false, reason: 'Catalog read failed' })
      : { available: false, reason: config.catalogEnabled ? 'No website' : 'Catalog scan is switched off' },
    safe('traffic', () => findTraffic(domain), { ok: false, reason: 'Traffic lookup failed' }),
    safe('contacts', () => findDecisionMakers(domain), { ok: false, reason: 'Contact lookup failed' }),
  ]);

  const now = new Date().toISOString();
  const traffic = trafficRaw.ok
    ? { available: true, ...trafficRaw, fetchedAt: now, note: 'Estimate from a third-party provider, not exact.' }
    : { available: false, reason: trafficRaw.reason };
  const contacts = contactsRaw.ok
    ? { available: true, ...contactsRaw, fetchedAt: now }
    : { available: false, reason: contactsRaw.reason };

  return {
    fields: { techStack, catalog, traffic, contacts },
    report: {
      techApps: techStack?.apps?.length || 0,
      catalog: !!catalog?.available,
      traffic: !!traffic.available,
      decisionMakers: contacts.people?.length || 0,
    },
  };
}

export default { detectTechStack, collectCatalog, collectStoreIntel, attachWorkEmail };