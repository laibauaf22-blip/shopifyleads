// SITE SIGNALS (Phase 2) — library-only enrichment, no AI.
//
// Reads a store's own pages (homepage + about/contact pages) with axios +
// cheerio and pulls out facts that libraries can get EXACTLY right:
//   - address       from schema.org JSON-LD / microdata (most reliable),
//                   else from an <address>/contact block on the page
//   - company socials  from the store's own links + JSON-LD "sameAs"
//   - founder/owner HINTS  from JSON-LD "founder" or about-page sentences
//                   ("founded by ...") — hints only, verified in Phase 4
//   - contacts      phones (validated with libphonenumber-js) + emails,
//                   used later to cross-check the scraped lead
//   - site audit    tracking pixels, email/reviews/chat apps, SEO basics,
//                   page weight, stale copyright year, etc.
//   - findings      rule-based drawbacks, each with the evidence + page URL
//                   it came from. These are facts about the page HTML, not
//                   guesses, so they are safe to use in outreach.
//
// Everything returned carries a `source` URL. Nothing here throws: a store
// that can't be fetched returns { ok: false, error }.

import axios from 'axios';
import * as cheerio from 'cheerio';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import config, { randomUserAgent } from '../../config.js';
import logger from '../../utils/logger.js';
import { normalizeDomain } from '../dedupe.js';
import { detectTechStack } from './storeIntel.js';

const MAX_EXTRA_PAGES = 3; // about/contact pages after the homepage
const MAX_PAGE_ATTEMPTS = 5;
const DEFAULT_EXTRA_PATHS = ['/pages/about-us', '/pages/about', '/pages/contact', '/pages/our-story'];
const EXTRA_PAGE_PATTERN = /about|our-?story|story|contact|team|founder|who-we-are/i;

// ---------------------------------------------------------------------------
// Fetching
// ---------------------------------------------------------------------------

async function fetchPage(url) {
  const started = Date.now();
  try {
    const res = await axios.get(url, {
      timeout: config.requestTimeoutMs,
      maxRedirects: 5,
      maxContentLength: config.maxHtmlResponseBytes,
      maxBodyLength: config.maxHtmlResponseBytes,
      responseType: 'text',
      headers: {
        'User-Agent': randomUserAgent(),
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      validateStatus: (s) => s >= 200 && s < 400,
    });
    const html = typeof res.data === 'string' ? res.data : '';
    const finalUrl = res.request?.res?.responseUrl || url;
    return { url: finalUrl, html, status: res.status, ms: Date.now() - started, bytes: Buffer.byteLength(html) };
  } catch (err) {
    return { url, html: '', status: err?.response?.status || 0, ms: Date.now() - started, error: err.message };
  }
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const asArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

function absoluteUrl(href, base) {
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

function typesOf(node) {
  return asArray(node?.['@type']).map((t) => String(t).toLowerCase());
}

// ---------------------------------------------------------------------------
// Social links
// ---------------------------------------------------------------------------

// Handles that belong to Shopify / theme demos, not to the store.
const PLATFORM_DEFAULT_HANDLES = new Set(['shopify', 'shopifyplus', 'shopifypartners', 'shopifydevs', 'yourstore', 'yourhandle']);
const IG_RESERVED = new Set(['p', 'reel', 'reels', 'explore', 'accounts', 'stories', 'tv', 'direct']);
const FB_RESERVED = new Set(['sharer', 'sharer.php', 'share', 'share.php', 'dialog', 'plugins', 'tr', 'login', 'login.php', 'help', 'policies', 'events', 'watch', 'hashtag', 'photo', 'photo.php', 'story.php', 'permalink.php']);
const X_RESERVED = new Set(['intent', 'share', 'home', 'i', 'search', 'hashtag', 'login']);
const PIN_RESERVED = new Set(['pin', 'pins', 'share', 'search', 'ideas']);

/** Classifies one link. Returns { platform, handle, url, kind } or null. */
export function classifySocialLink(href) {
  let u;
  try {
    u = new URL(href);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^(www|m|mobile|web|[a-z]{2})\./, '');
  const segs = u.pathname.split('/').filter(Boolean);
  const first = (segs[0] || '').toLowerCase();
  const ok = (h) => h && !PLATFORM_DEFAULT_HANDLES.has(h.toLowerCase().replace(/^@/, ''));

  if (/(^|\.)instagram\.com$/.test(host)) {
    if (!first || IG_RESERVED.has(first) || !/^[a-z0-9._]{1,30}$/i.test(segs[0]) || !ok(segs[0])) return null;
    return { platform: 'instagram', handle: segs[0], url: `https://www.instagram.com/${segs[0]}/`, kind: 'profile' };
  }
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host)) {
    if (first === 'profile.php') {
      const id = u.searchParams.get('id');
      return id ? { platform: 'facebook', handle: id, url: `https://www.facebook.com/profile.php?id=${id}`, kind: 'profile' } : null;
    }
    if (first === 'pages' && segs.length >= 2) {
      const path = segs.slice(0, 3).join('/');
      return { platform: 'facebook', handle: segs[1], url: `https://www.facebook.com/${path}`, kind: 'page' };
    }
    if (first === 'groups' && segs[1]) {
      return { platform: 'facebook', handle: segs[1], url: `https://www.facebook.com/groups/${segs[1]}`, kind: 'group' };
    }
    if (!first || FB_RESERVED.has(first) || !ok(segs[0])) return null;
    return { platform: 'facebook', handle: segs[0], url: `https://www.facebook.com/${segs[0]}`, kind: 'page' };
  }
  if (/(^|\.)linkedin\.com$/.test(host)) {
    const kinds = { company: 'company', in: 'person', school: 'company', showcase: 'company' };
    if (!kinds[first] || !segs[1] || !ok(segs[1])) return null;
    return { platform: 'linkedin', handle: segs[1], url: `https://www.linkedin.com/${first}/${segs[1]}/`, kind: kinds[first] };
  }
  if (/(^|\.)tiktok\.com$/.test(host)) {
    if (!segs[0]?.startsWith('@') || !ok(segs[0])) return null;
    return { platform: 'tiktok', handle: segs[0], url: `https://www.tiktok.com/${segs[0]}`, kind: 'profile' };
  }
  if (/(^|\.)(twitter\.com|x\.com)$/.test(host)) {
    if (!first || X_RESERVED.has(first) || !/^\w{1,15}$/.test(segs[0]) || !ok(segs[0])) return null;
    return { platform: 'x', handle: segs[0], url: `https://x.com/${segs[0]}`, kind: 'profile' };
  }
  if (/(^|\.)youtube\.com$/.test(host)) {
    let path = null;
    if (segs[0]?.startsWith('@')) path = segs[0];
    else if (['channel', 'c', 'user'].includes(first) && segs[1]) path = `${first}/${segs[1]}`;
    if (!path || !ok(path.split('/').pop())) return null;
    return { platform: 'youtube', handle: path, url: `https://www.youtube.com/${path}`, kind: 'channel' };
  }
  if (/(^|\.)pinterest\.[a-z.]+$/.test(host)) {
    if (!first || PIN_RESERVED.has(first) || !/^\w{1,30}$/.test(segs[0]) || !ok(segs[0])) return null;
    return { platform: 'pinterest', handle: segs[0], url: `https://www.pinterest.com/${segs[0]}/`, kind: 'profile' };
  }
  return null;
}

// ---------------------------------------------------------------------------
// JSON-LD + microdata
// ---------------------------------------------------------------------------

function collectJsonLdNodes($) {
  const nodes = [];
  const walk = (n, depth = 0) => {
    if (!n || typeof n !== 'object' || depth > 6) return;
    if (Array.isArray(n)) return n.forEach((x) => walk(x, depth + 1));
    nodes.push(n);
    if (n['@graph']) walk(n['@graph'], depth + 1);
  };
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).contents().text();
    try {
      walk(JSON.parse(raw));
    } catch {
      // Some themes ship invalid JSON-LD; skip it.
    }
  });
  return nodes;
}

function postalAddressToObject(a, source, via) {
  if (!a) return null;
  if (typeof a === 'string') {
    const formatted = clean(a);
    return formatted.length >= 10 ? { formatted, source, via, verified: false } : null;
  }
  const country = typeof a.addressCountry === 'object' ? a.addressCountry?.name : a.addressCountry;
  const parts = {
    street: clean(a.streetAddress) || null,
    city: clean(a.addressLocality) || null,
    region: clean(a.addressRegion) || null,
    postalCode: clean(a.postalCode) || null,
    country: clean(country) || null,
  };
  const formatted = [parts.street, parts.city, parts.region, parts.postalCode, parts.country].filter(Boolean).join(', ');
  if (!formatted || (!parts.street && !parts.city)) return null;
  return { formatted, ...parts, source, via, verified: false };
}

const ORG_TYPES = /organization|localbusiness|store|corporation|onlinestore|onlinebusiness|brand/;

function readStructuredData($, pageUrl) {
  const out = { addresses: [], sameAs: [], founders: [], phones: [], emails: [], orgName: null };
  for (const node of collectJsonLdNodes($)) {
    const types = typesOf(node).join(' ');
    const isOrg = ORG_TYPES.test(types);
    if (isOrg && !out.orgName && node.name) out.orgName = clean(node.name);
    for (const addr of asArray(node.address)) {
      const a = postalAddressToObject(addr, pageUrl, 'schema');
      if (a) out.addresses.push(a);
    }
    if (isOrg) {
      out.sameAs.push(...asArray(node.sameAs).filter((s) => typeof s === 'string'));
      for (const f of asArray(node.founder)) {
        const name = clean(typeof f === 'string' ? f : f?.name);
        if (name) out.founders.push({ name, title: 'Founder', source: pageUrl, via: 'schema' });
      }
      if (node.telephone) out.phones.push(String(node.telephone));
      if (node.email) out.emails.push(String(node.email).replace(/^mailto:/i, ''));
    }
  }
  // Microdata fallback: <div itemprop="address" itemscope ...>
  $('[itemprop="address"]').each((_, el) => {
    const $el = $(el);
    const get = (p) => clean($el.find(`[itemprop="${p}"]`).first().text());
    const a = postalAddressToObject(
      {
        streetAddress: get('streetAddress'),
        addressLocality: get('addressLocality'),
        addressRegion: get('addressRegion'),
        postalCode: get('postalCode'),
        addressCountry: get('addressCountry'),
      },
      pageUrl,
      'microdata'
    );
    if (a) out.addresses.push(a);
  });
  return out;
}

// ---------------------------------------------------------------------------
// Address from visible page text (fallback)
// ---------------------------------------------------------------------------

function readTextAddresses($, pageUrl) {
  const found = [];
  const consider = (text) => {
    const t = clean(text);
    if (t.length < 15 || t.length > 220) return;
    if (/@|https?:|www\.|©|copyright/i.test(t)) return;
    if (!/\d/.test(t) || !/,/.test(t)) return; // a street address has numbers and commas
    found.push({ formatted: t, source: pageUrl, via: 'page-text', verified: false });
  };
  $('address').each((_, el) => consider($(el).text()));
  $('[class*="address" i], [id*="address" i]').each((_, el) => {
    if ($(el).find('input, form, select').length) return; // skip address FORMS
    consider($(el).text());
  });
  return found.slice(0, 3);
}

// ---------------------------------------------------------------------------
// Founder / owner hints from about-page sentences
// ---------------------------------------------------------------------------

const NAME = "[A-Z][a-zA-Z'’-]+(?:\\s+[A-Z][a-zA-Z'’-]+){1,2}";
const TITLE = '[Cc]o-?[Ff]ounder|[Ff]ounder|[Oo]wner|CEO|[Cc]reative [Dd]irector';
const FOUNDER_PATTERNS = [
  { re: new RegExp(`\\b(?:founded|started|created|established|launched)\\s+(?:in\\s+\\d{4}\\s+)?by\\s+(${NAME})`, 'g'), title: 'Founder' },
  { re: new RegExp(`\\b(${NAME}),?\\s+(?:is\\s+)?(?:the\\s+|our\\s+)?(${TITLE})\\b`, 'g'), titleGroup: 2 },
  { re: new RegExp(`\\b(${TITLE})\\s*[:\\-–—]\\s*(${NAME})`, 'g'), nameGroup: 2, titleGroup: 1 },
];
const NOT_A_NAME = /^(Our|The|We|About|Hello|Shop|Welcome|Meet|Story|Home|Contact|This|Each|Every|All|Free|New)\b/;

function readFounderHints($, pageUrl) {
  const text = clean($('body').clone().find('script,style,noscript').remove().end().text());
  const hints = [];
  for (const p of FOUNDER_PATTERNS) {
    for (const m of text.matchAll(p.re)) {
      const name = clean(m[p.nameGroup || 1]).replace(/^(Meet|Hi|Hello|I['’]?m)\s+/, '');
      if (!name || NOT_A_NAME.test(name) || name.split(' ').length < 2) continue;
      const title = p.title || clean(m[p.titleGroup]);
      const i = m.index || 0;
      hints.push({ name, title, source: pageUrl, via: 'page-text', quote: text.slice(Math.max(0, i - 60), i + m[0].length + 60) });
      if (hints.length >= 5) return hints;
    }
  }
  return hints;
}

// ---------------------------------------------------------------------------
// Contacts (cross-check only)
// ---------------------------------------------------------------------------

function readContacts($, extraPhones, extraEmails, countryCode) {
  const phones = new Set();
  const emails = new Set();
  const addPhone = (raw) => {
    const p = parsePhoneNumberFromString(String(raw).replace(/^tel:/i, ''), countryCode || undefined);
    if (p?.isValid()) phones.add(p.number); // E.164
  };
  $('a[href^="tel:" i]').each((_, el) => addPhone($(el).attr('href')));
  extraPhones.forEach(addPhone);
  $('a[href^="mailto:" i]').each((_, el) => {
    const e = String($(el).attr('href')).replace(/^mailto:/i, '').split('?')[0].trim().toLowerCase();
    if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(e)) emails.add(e);
  });
  extraEmails.forEach((e) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(e) && emails.add(e.toLowerCase()));
  return { phones: [...phones], emails: [...emails] };
}

// ---------------------------------------------------------------------------
// Site audit (homepage)
// ---------------------------------------------------------------------------

const TECH_PATTERNS = {
  shopify: /cdn\.shopify\.com|Shopify\.theme|myshopify\.com/i,
  metaPixel: /connect\.facebook\.net\/[^"']*fbevents\.js|fbq\(\s*['"]init/i,
  googleAnalytics: /googletagmanager\.com\/gtag\/js\?id=G-|gtag\(\s*['"]config['"]\s*,\s*['"]G-|google-analytics\.com/i,
  googleTagManager: /googletagmanager\.com\/gtm\.js|['"]GTM-[A-Z0-9]{4,}['"]/i,
  googleAds: /gtag\(\s*['"]config['"]\s*,\s*['"]AW-/i,
  tiktokPixel: /analytics\.tiktok\.com/i,
  pinterestTag: /s\.pinimg\.com\/ct\/core\.js|pintrk\(/i,
  snapPixel: /sc-static\.net\/scevent/i,
  klaviyo: /klaviyo\.com/i,
  mailchimp: /chimpstatic\.com|list-manage\.com/i,
  omnisend: /omnisnippet|omnisend\.com/i,
  privy: /privy\.com/i,
  judgeMe: /judge\.me|judgeme/i,
  yotpo: /yotpo\.com/i,
  loox: /loox\.io/i,
  okendo: /okendo\.io/i,
  stamped: /stamped\.io/i,
  reviewsIo: /reviews\.io|reviews\.co\.uk/i,
  trustpilot: /trustpilot\.com/i,
  gorgias: /gorgias\.(chat|io)/i,
  tidio: /tidio(chat)?\.co/i,
  zendesk: /zdassets\.com|zopim/i,
  intercom: /intercom(cdn)?\.(io|com)/i,
  shopifyInbox: /shopify-chat|shopify_chat|inbox\.shopify/i,
  whatsapp: /wa\.me\/|api\.whatsapp\.com/i,
  klarna: /klarna/i,
  afterpay: /afterpay|clearpay/i,
  sezzle: /sezzle/i,
  shopPay: /shop-pay|shopify-payment-button|shop_pay/i,
};
const TECH_GROUPS = {
  emailMarketing: ['klaviyo', 'mailchimp', 'omnisend', 'privy'],
  reviews: ['judgeMe', 'yotpo', 'loox', 'okendo', 'stamped', 'reviewsIo', 'trustpilot'],
  liveChat: ['gorgias', 'tidio', 'zendesk', 'intercom', 'shopifyInbox', 'whatsapp'],
  buyNowPayLater: ['klarna', 'afterpay', 'sezzle'],
};

function auditHomepage($, page) {
  const html = page.html;
  const tech = Object.fromEntries(Object.entries(TECH_PATTERNS).map(([k, re]) => [k, re.test(html)]));
  const groups = Object.fromEntries(
    Object.entries(TECH_GROUPS).map(([g, keys]) => [g, keys.filter((k) => tech[k])])
  );
  const imgs = $('img');
  const missingAlt = imgs.filter((_, el) => !clean($(el).attr('alt'))).length;
  const pageHost = normalizeDomain(page.url);
  const thirdPartyHosts = new Set();
  $('script[src]').each((_, el) => {
    const src = absoluteUrl($(el).attr('src'), page.url);
    if (!src) return;
    const h = normalizeDomain(src);
    if (h && h !== pageHost && !h.endsWith('shopify.com') && !h.endsWith('shopifycdn.com')) thirdPartyHosts.add(h);
  });
  const footerText = clean($('footer').text()) || clean($('body').text()).slice(-3000);
  const years = [...footerText.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/gi)].map((m) => +m[1]);
  const title = clean($('title').first().text());
  const metaDescription = clean($('meta[name="description" i]').attr('content'));
  const themeMatch = html.match(/Shopify\.theme\s*=\s*\{[^}]*?"name"\s*:\s*"([^"]+)"/);

  return {
    url: page.url,
    https: page.url.startsWith('https://'),
    responseMs: page.ms,
    htmlKb: Math.round(page.bytes / 1024),
    title,
    titleLength: title.length,
    metaDescriptionLength: metaDescription.length,
    h1Count: $('h1').length,
    images: imgs.length,
    imagesMissingAlt: missingAlt,
    hasViewport: $('meta[name="viewport" i]').length > 0,
    hasOgImage: $('meta[property="og:image" i]').length > 0,
    hasStructuredData: $('script[type="application/ld+json"]').length > 0,
    scriptCount: $('script').length,
    thirdPartyScriptHosts: thirdPartyHosts.size,
    hasNewsletterForm:
      $('input[name="contact[email]"], form[action*="/contact"] input[type="email"], form[action*="newsletter" i] input[type="email"]').length > 0,
    hasBlogLink: $('a[href*="/blogs/"]').length > 0,
    hasRefundPolicyLink: $('a[href*="refund" i]').length > 0,
    hasPrivacyPolicyLink: $('a[href*="privacy" i]').length > 0,
    copyrightYear: years.length ? Math.max(...years) : null,
    shopifyTheme: themeMatch ? themeMatch[1] : null,
    tech,
    techGroups: groups,
  };
}

/** Turns the audit into pitchable drawbacks. Each one is a checked fact. */
export function buildFindings(audit, socialsFound) {
  if (!audit) return [];
  const f = [];
  const add = (key, severity, issue, evidence) => f.push({ key, severity, issue, evidence, source: audit.url });
  const t = audit.tech;
  const g = audit.techGroups;
  const thisYear = new Date().getUTCFullYear();

  if (!audit.https) add('no_https', 'high', 'Site does not load over HTTPS', 'Homepage URL is http://');
  if (!t.metaPixel) add('no_meta_pixel', 'high', 'No Meta (Facebook/Instagram) Pixel found — ad visitors cannot be retargeted', 'fbevents.js / fbq("init") not in homepage HTML');
  if (!t.googleAnalytics && !t.googleTagManager) add('no_analytics', 'medium', 'No Google Analytics / Tag Manager found — traffic is not being measured', 'No gtag G- or GTM container in homepage HTML');
  if (!g.emailMarketing.length && !audit.hasNewsletterForm) add('no_email_capture', 'high', 'No email signup or email-marketing tool found — visitors leave without being captured', 'No Klaviyo/Mailchimp/Omnisend/Privy and no newsletter form');
  else if (!g.emailMarketing.length) add('no_email_tool', 'medium', 'Newsletter form exists but no email-marketing tool detected (no automated flows like abandoned cart)', 'No Klaviyo/Mailchimp/Omnisend/Privy in homepage HTML');
  if (!g.reviews.length) add('no_reviews_app', 'medium', 'No product-reviews app found — little social proof on the store', 'No Judge.me/Yotpo/Loox/Okendo/Stamped/Reviews.io/Trustpilot');
  if (!g.liveChat.length) add('no_live_chat', 'low', 'No live chat or WhatsApp button found', 'No chat widget scripts or wa.me links');
  if (audit.images >= 5 && audit.imagesMissingAlt / audit.images > 0.3) {
    add('missing_alt', 'medium', 'Many images have no alt text (hurts SEO and accessibility)', `${audit.imagesMissingAlt} of ${audit.images} images missing alt`);
  }
  if (!audit.metaDescriptionLength) add('no_meta_description', 'medium', 'Homepage has no meta description (weak Google snippet)', 'No <meta name="description">');
  if (!audit.titleLength) add('no_title', 'medium', 'Homepage has no <title>', 'Empty <title>');
  else if (audit.titleLength > 70) add('long_title', 'low', 'Homepage title is too long and gets cut off in Google', `${audit.titleLength} characters`);
  if (audit.h1Count === 0) add('no_h1', 'low', 'Homepage has no H1 heading', '0 <h1> tags');
  if (!audit.hasViewport) add('no_viewport', 'high', 'No mobile viewport tag — page may not be mobile friendly', 'No <meta name="viewport">');
  if (!audit.hasOgImage) add('no_og_image', 'low', 'No social share image (links shared on Facebook/WhatsApp look plain)', 'No og:image meta tag');
  if (audit.htmlKb > 500 || audit.thirdPartyScriptHosts > 15) add('heavy_page', 'medium', 'Homepage is heavy and likely slow on mobile', `${audit.htmlKb} KB HTML, ${audit.thirdPartyScriptHosts} third-party script hosts`);
  if (audit.responseMs > 3000) add('slow_response', 'medium', 'Server responded slowly to our request', `${audit.responseMs} ms to fetch homepage HTML`);
  if (!audit.hasBlogLink) add('no_blog', 'low', 'No blog found — missing free SEO traffic from content', 'No /blogs/ links on homepage');
  if (!audit.hasRefundPolicyLink) add('no_refund_policy_link', 'low', 'No visible refund/return policy link (trust issue for new buyers)', 'No link containing "refund"');
  if (audit.copyrightYear && audit.copyrightYear < thisYear - 1) add('stale_copyright', 'low', 'Footer copyright year is outdated — site looks unmaintained', `© ${audit.copyrightYear}`);
  if (!socialsFound) add('no_socials', 'medium', 'No social media profiles linked from the store', 'No Instagram/Facebook/TikTok/LinkedIn links found');
  if (audit.tech.shopify && !audit.tech.shopPay) add('no_shop_pay', 'low', 'Shop Pay / express checkout button not detected', 'No Shop Pay markup on homepage');
  return f;
}

// ---------------------------------------------------------------------------
// One page -> raw signals
// ---------------------------------------------------------------------------

export function analyzeHtml(html, pageUrl, { countryCode, isHomepage = false, pageMeta } = {}) {
  const $ = cheerio.load(html || '');
  const sd = readStructuredData($, pageUrl);

  const socials = [];
  const pushSocial = (href, via, inFooter) => {
    const s = classifySocialLink(href);
    if (s) socials.push({ ...s, source: pageUrl, via, weight: via === 'schema' ? 5 : inFooter ? 2 : 1 });
  };
  sd.sameAs.forEach((href) => pushSocial(href, 'schema', false));
  $('a[href]').each((_, el) => {
    const href = absoluteUrl($(el).attr('href'), pageUrl);
    if (href) pushSocial(href, 'link', $(el).closest('footer').length > 0);
  });

  const host = normalizeDomain(pageUrl);
  const internalLinks = [];
  $('a[href]').each((_, el) => {
    const href = absoluteUrl($(el).attr('href'), pageUrl);
    if (!href) return;
    try {
      const u = new URL(href);
      if (normalizeDomain(href) === host && EXTRA_PAGE_PATTERN.test(u.pathname)) {
        internalLinks.push(`${u.origin}${u.pathname}`);
      }
    } catch {
      /* ignore */
    }
  });

  return {
    orgName: sd.orgName,
    addresses: [...sd.addresses, ...readTextAddresses($, pageUrl)],
    socials,
    founderHints: [...sd.founders, ...readFounderHints($, pageUrl)],
    contacts: readContacts($, sd.phones, sd.emails, countryCode),
    internalLinks: [...new Set(internalLinks)],
    audit: isHomepage && pageMeta ? auditHomepage($, { ...pageMeta, html }) : null,
  };
}

// ---------------------------------------------------------------------------
// Merge + pick best
// ---------------------------------------------------------------------------

const ADDRESS_RANK = { schema: 3, microdata: 2, 'page-text': 1 };

function pickAddress(addresses) {
  if (!addresses.length) return null;
  const sorted = [...addresses].sort(
    (a, b) => (ADDRESS_RANK[b.via] || 0) - (ADDRESS_RANK[a.via] || 0) || (b.street ? 1 : 0) - (a.street ? 1 : 0)
  );
  return sorted[0];
}

function pickSocials(socials) {
  const best = {};
  const score = {};
  for (const s of socials) {
    // Personal LinkedIn (/in/) links are owner/employee profiles, not the company page.
    const key = s.platform === 'linkedin' && s.kind === 'person' ? 'linkedinPerson' : s.platform;
    const id = `${key}|${s.url.toLowerCase()}`;
    score[id] = (score[id] || 0) + s.weight;
    if (!best[key] || score[id] > score[`${key}|${best[key].url.toLowerCase()}`]) {
      best[key] = { url: s.url, handle: s.handle, kind: s.kind, source: s.source, via: s.via, verified: false };
    }
  }
  return best;
}

function dedupeHints(hints) {
  const seen = new Map();
  for (const h of hints) {
    const k = h.name.toLowerCase();
    if (!seen.has(k) || h.via === 'schema') seen.set(k, h);
  }
  return [...seen.values()];
}

// ---------------------------------------------------------------------------
// Optional: verify address with OpenStreetMap Nominatim (free)
// Policy: max 1 request/second and a real User-Agent with contact info.
// Off unless ADDRESS_GEOCODE_ENABLED=true.
// ---------------------------------------------------------------------------

let nominatimChain = Promise.resolve();
export function geocodeAddress(formatted) {
  if (!config.addressGeocodeEnabled || !formatted) return Promise.resolve(null);
  const run = async () => {
    try {
      const res = await axios.get('https://nominatim.openstreetmap.org/search', {
        params: { q: formatted, format: 'jsonv2', limit: 1, addressdetails: 1 },
        timeout: 10000,
        headers: { 'User-Agent': `Scrappx-lead-enrichment/1.0 (${config.adminAlertEmail || 'admin'})` },
      });
      const hit = res.data?.[0];
      return hit ? { lat: +hit.lat, lon: +hit.lon, displayName: hit.display_name, source: 'openstreetmap-nominatim' } : null;
    } catch (err) {
      logger.debug(`[siteSignals] Geocode failed: ${err.message}`);
      return null;
    } finally {
      await new Promise((r) => setTimeout(r, 1100));
    }
  };
  const p = nominatimChain.then(run);
  nominatimChain = p.catch(() => null);
  return p;
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/**
 * Collects all library-based signals for one store.
 * @param {string} websiteUrl
 * @param {{ countryCode?: string }} opts  ISO-2 country for phone validation
 */
export async function collectSiteSignals(websiteUrl, { countryCode } = {}) {
  let start;
  try {
    start = new URL(/^https?:\/\//i.test(websiteUrl) ? websiteUrl : `https://${websiteUrl}`);
  } catch {
    return { ok: false, error: 'Invalid website URL' };
  }

  const home = await fetchPage(start.origin + '/');
  if (!home.html) return { ok: false, error: `Homepage could not be fetched (${home.error || home.status})` };

  const pages = [{ url: home.url, status: home.status, ms: home.ms }];
  const homeData = analyzeHtml(home.html, home.url, { countryCode, isHomepage: true, pageMeta: home });
  const all = [homeData];

  const origin = new URL(home.url).origin;
  const candidates = [...homeData.internalLinks, ...DEFAULT_EXTRA_PATHS.map((p) => origin + p)];
  const tried = new Set([home.url.replace(/\/$/, '')]);
  let fetched = 0;
  let attempts = 0;
  for (const url of candidates) {
    const key = url.replace(/\/$/, '');
    if (tried.has(key)) continue;
    if (fetched >= MAX_EXTRA_PAGES || attempts >= MAX_PAGE_ATTEMPTS) break;
    tried.add(key);
    attempts += 1;
    const page = await fetchPage(url);
    if (!page.html) continue;
    fetched += 1;
    pages.push({ url: page.url, status: page.status, ms: page.ms });
    all.push(analyzeHtml(page.html, page.url, { countryCode }));
  }

  const address = pickAddress(all.flatMap((d) => d.addresses));
  if (address) {
    const geo = await geocodeAddress(address.formatted);
    if (geo) Object.assign(address, { geo, verified: true });
  }
  const companySocials = pickSocials(all.flatMap((d) => d.socials));
  const ownerHints = dedupeHints(all.flatMap((d) => d.founderHints));
  const contacts = {
    phones: [...new Set(all.flatMap((d) => d.contacts.phones))],
    emails: [...new Set(all.flatMap((d) => d.contacts.emails))],
  };
  const audit = homeData.audit;
  const findings = buildFindings(audit, Object.keys(companySocials).some((k) => k !== 'linkedinPerson'));

  const sources = [...new Set([...pages.map((p) => p.url), ...Object.values(companySocials).map((s) => s.url)])];

  return {
    ok: true,
    websiteUrl: home.url,
    domain: normalizeDomain(home.url),
    orgName: all.find((d) => d.orgName)?.orgName || null,
    fetchedAt: new Date().toISOString(),
    pages,
    address,
    companySocials,
    ownerHints,
    contacts,
    audit,
    findings,
    // Phase 9: apps the store runs (Klaviyo, Gorgias, Recharge, Judge.me...)
    techStack: detectTechStack(home.html),
    sources,
  };
}

/**
 * Maps signals to LeadEnrichment columns (see enrichmentStore.js
 * saveEnrichmentResult). Owner is saved only as an unverified hint here;
 * Gemini (Phase 3) and the verifier (Phase 4) confirm or drop it.
 */
export function toEnrichmentFields(signals) {
  if (!signals?.ok) return {};
  const top = signals.ownerHints[0];
  return {
    address: signals.address || undefined,
    companySocials: Object.keys(signals.companySocials).length ? signals.companySocials : undefined,
    owner: top
      ? {
          name: top.name,
          title: top.title,
          linkedin: null,
          // A personal LinkedIn linked from the store. Not assumed to be the
          // owner's until Phase 4 matches it against the owner's name.
          linkedinCandidate: signals.companySocials.linkedinPerson?.url || null,
          instagram: null,
          facebook: null,
          sources: [top.source],
          status: 'hint-unverified',
        }
      : undefined,
    siteAudit: {
      audit: signals.audit,
      pages: signals.pages,
      contacts: signals.contacts,
      ownerHints: signals.ownerHints,
      orgName: signals.orgName,
      fetchedAt: signals.fetchedAt,
    },
    techStack: signals.techStack || undefined,
    drawbacks: signals.findings.map((f) => ({ ...f, origin: 'site-audit' })),
    sources: signals.sources,
  };
}