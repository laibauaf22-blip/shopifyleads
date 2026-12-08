import * as cheerio from 'cheerio';
import {
  getCountries,
  getCountryCallingCode,
  findPhoneNumbersInText,
  parsePhoneNumberFromString,
} from 'libphonenumber-js';
import logger from '../utils/logger.js';

// --------------------------- CHEERIO PARSE CACHE ---------------------------
//
// Previously nearly every extractor in this file (extractFooterHtml,
// extractHeaderHtml, extractPriorityContactHtml, extractFloatingCallHtml,
// extractEmails, extractJsonLdPhoneCandidates, htmlToSearchableText,
// runPhoneExtractionSteps, hasPhoneEvidence, ...) called cheerio.load(html)
// independently. storeScraper.js runs several of these back-to-back on the
// EXACT SAME html string (e.g. one sanitized contact-page chunk gets fed to
// extractPrimaryEmail() and then extractPrimaryPhone(), and
// extractPrimaryPhone() alone fans out into 4-5 more functions that each
// re-parsed that same string internally) — so a single store could trigger
// 50-70+ full cheerio.load() calls, each building a brand-new DOM tree. On
// the Heroku dyno, that repeated allocation outran V8's garbage collector
// and RSS climbed in a straight line until Heroku SIGKILLed the process
// (R14 -> R15, "Memory quota vastly exceeded").
//
// getCheerioDoc() below memoizes cheerio.load() per unique html string: the
// first caller for a given chunk pays the parse cost, every extractor
// called with that same chunk right after reuses the already-built DOM.
// This is safe because every extractor in this file only READS from the
// loaded document ($(...).attr()/.text()/.html()) — none of them mutate it
// (no .remove()/.empty()/.replaceWith()/etc anywhere in this file), so
// sharing one parsed tree across callers can never let one extractor's
// side effects leak into another's.
//
// The cache is deliberately tiny and FIFO-evicted: it only needs to survive
// the handful of back-to-back calls storeScraper.js makes on one html chunk
// at a time, never the lifetime of a whole job. clearCheerioCache() is
// called by storeScraper.js right after each store's extraction pass
// finishes, so a store's (potentially large) html strings and their parsed
// DOM trees are freed immediately rather than lingering while the next
// store is being scraped.
const CHEERIO_CACHE_MAX_ENTRIES = 6;
const cheerioCache = new Map(); // html string -> loaded CheerioAPI

/**
 * Drop-in replacement for cheerio.load(html) that reuses an
 * already-parsed document for the same html string instead of re-parsing
 * it. Every extractor in this file should call this instead of
 * cheerio.load() directly.
 */
export function getCheerioDoc(html) {
  if (!html) return cheerio.load('');

  const cached = cheerioCache.get(html);
  if (cached) return cached;

  const $ = cheerio.load(html);

  // FIFO eviction — bounds memory even if a caller ends up running this
  // across many distinct html chunks without ever clearing the cache.
  if (cheerioCache.size >= CHEERIO_CACHE_MAX_ENTRIES) {
    const oldestKey = cheerioCache.keys().next().value;
    cheerioCache.delete(oldestKey);
  }
  cheerioCache.set(html, $);
  return $;
}

/**
 * Clears every cached parsed document. Call this once a store's extraction
 * pass is fully finished (see storeScraper.js) so nothing from that store
 * is held in memory while the next one is processed.
 */
export function clearCheerioCache() {
  cheerioCache.clear();
}

// --------------------------- SANITIZATION ---------------------------

// Strips content that can never contain a real phone/email/store-name
// (inline JS, CSS, SVG paths, comments) before we run any regex or cheerio
// parsing on a page. Modern Shopify themes routinely ship 500KB-2MB+ of
// inline JSON/JS/CSS per page; scanning ALL of that with regex + parsing it
// into a DOM tree (cheerio.load) multiple times per store is expensive
// synchronous CPU work that blocks Node's single event loop long enough to
// stall unrelated requests (like the frontend's progress-poll) when several
// stores are processed concurrently. Stripping the noise first, and capping
// the result to a sane max length, keeps per-store CPU cost small and bounded.
const MAX_EXTRACTION_LENGTH = 400_000; // ~400KB of actual markup/text is more than enough

// Matches an image/asset filename reference no matter how it's written:
// full "https://cdn.shopify.com/.../name-1676031119.jpg", protocol-relative
// "//cdn.shopify.com/.../name-1676031119.jpg" (very common in Shopify themes
// that use the older `asset_url`/`image_url` liquid filters), a bare
// relative path "/cdn/shop/files/name-1676031119.jpg", or the same sitting
// inside a lazy-load attribute the old code didn't know about (data-original,
// data-zoom-image, data-bgset, data-large, etc. — themes invent new ones
// constantly). Matching on the file extension itself, rather than on a fixed
// attribute-name allowlist or requiring a "https?://" prefix, is what
// actually catches every form these URLs show up in. This is the fix for
// image/version-number digit runs (e.g. Shopify CDN cache-busting numbers,
// product/variant IDs) being misread as a store's real phone number.
// NOTE: the prefix and query-string parts are LENGTH-CAPPED ({0,500} instead
// of an unbounded `*`). An unbounded greedy `[^\s"'<>=]*` here is a
// catastrophic-backtracking hazard: on a long run of non-whitespace/quote
// characters with no "." anywhere in it (a base64 data-URI, a long hash/
// token, minified JSON that slipped past the earlier script/style strip),
// the regex engine has to backtrack across the ENTIRE run at every single
// starting position before it can give up — effectively O(n^2) — which can
// hang the whole scrape on one store. Filenames are realistically never
// anywhere near 500 chars, so this cap costs nothing on real matches.
const ASSET_URL_REGEX = /[^\s"'<>=]{0,500}\.(?:jpe?g|png|gif|webp|svg|ico|bmp|avif|tiff?|woff2?|ttf|eot|mp4|webm)(?:\?[^\s"'<>]{0,500})?/gi;

// --------------------------- WIDGET / THIRD-PARTY BLACKLIST ---------------------------

// Known chat, help-desk, courier-tracking, review, scheduling and marketing
// widget providers. These are the #1 source of "wrong" numbers on a
// scraped page — a live-chat bubble, an "AfterShip"/parcel-tracking embed,
// or a booking widget frequently prints ITS OWN support number or renders a
// tel: link pointing to the widget vendor's own hotline, not the store's.
// We strip any block (iframe OR any element carrying one of these
// class/id fingerprints) that belongs to one of these providers before
// phone/email extraction ever sees the page, so their numbers can never
// leak into results in the first place.
const WIDGET_BLACKLIST_DOMAINS = [
  'tawk.to',
  'livechatinc.com',
  'widget.intercom.io',
  'intercom.io',
  'zdassets.com',
  'zendesk.com',
  'crisp.chat',
  'gorgias.chat',
  'gorgias.com',
  'tidio.co',
  'olark.com',
  'drift.com',
  'freshchat.com',
  'freshworks.com',
  'aftership.com',
  'trackingmore.com',
  '17track.net',
  'parcelpanel.com',
  'track123.com',
  'ordertracker.com',
  'shipstation.com',
  'calendly.com',
  'acuityscheduling.com',
  'klaviyo.com',
  'yotpo.com',
  'judge.me',
  // Stockist/dealer/store-locator widgets: these embed OTHER businesses'
  // (retail partners, resellers, stockists) own address and phone info on
  // the scraped store's "Stockists"/"Find a Retailer"/"Store Locator" page.
  // Each listed retailer is typically marked up with a class/id containing
  // "address" or "store" — exactly what extractPriorityContactHtml() below
  // treats as a high-confidence contact block — so without stripping these
  // widgets first, a random third-party stockist's number/address gets
  // extracted and reported as if it were the scraped store's own.
  'stockist.co',
  'storerocket.io',
  'storemapper.com',
  'storepoint.co',
];

const WIDGET_CLASS_ID_FINGERPRINTS = [
  'tawk',
  'livechat',
  'intercom',
  'zendesk',
  'zopim',
  'crisp-client',
  'gorgias',
  'tidio',
  'olark',
  'drift-widget',
  'freshchat',
  'aftership',
  'trackingmore',
  'track123',
  'parcel-panel',
  '17track',
  'shipment-tracker',
  'order-tracking',
  // See stockist.co/storerocket.io/etc comment above — same reasoning
  // applies to the class/id fingerprint pass for stores that self-host the
  // widget's markup rather than loading it from an iframe.
  'stockist',
  'store-locator',
  'storelocator',
  'storerocket',
  'store-rocket',
];

const escapeForRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const WIDGET_IFRAME_REGEX = new RegExp(
  `<iframe\\b[^>]*\\bsrc\\s*=\\s*["'][^"']*(?:${WIDGET_BLACKLIST_DOMAINS.map(escapeForRegex).join('|')})[^"']*["'][^>]*>[\\s\\S]*?<\\/iframe>`,
  'gi'
);

// Best-effort, non-nested-aware block stripper for elements whose class/id
// carries a known widget fingerprint. Not a real HTML parser (deliberately —
// running full cheerio.load() on the whole, uncapped page here would bring
// back the exact CPU cost this sanitize step exists to avoid), but it
// reliably clears the vendor's own <div>/<section> wrapper in the vast
// majority of real-world markup, which is all that's needed to keep a
// widget's own number out of the searchable text.
const WIDGET_CLASS_ID_REGEX = new RegExp(
  `<([a-z0-9]+)\\b[^>]*(?:class|id)\\s*=\\s*["'][^"']*(?:${WIDGET_CLASS_ID_FINGERPRINTS.map(escapeForRegex).join('|')})[^"']*["'][^>]*>[\\s\\S]*?<\\/\\1>`,
  'gi'
);

/**
 * Isolates the footer + header + contact/address-like section(s) of a page
 * using cheerio. Covers the semantic <footer>/<header> tags as well as
 * common class/id naming patterns (case-insensitive): footer, contact,
 * address, store-info, contact-info, get-in-touch, etc. This is the section
 * a store's real, authentic phone/email is overwhelmingly likely to be in.
 * Used as a lightweight, bounded pre-pass BEFORE the (uncapped-size) full
 * document is truncated by MAX_EXTRACTION_LENGTH below, so a store's footer
 * never gets silently cut off just because the rest of the page happened to
 * be huge.
 */
const PRIORITY_SECTION_CLASS_ID_PATTERN = /footer|contact|address|store-?info|get-?in-?touch/i;
const PRIORITY_SECTION_MAX_LENGTH = 60_000; // bounded so this pre-pass stays cheap even on huge pages

function extractPrioritySectionsForPreservation(html) {
  if (!html) return '';
  let $;
  try {
    $ = getCheerioDoc(html);
  } catch {
    return '';
  }

  const parts = [];
  const seen = new Set();
  let total = 0;

  const pushEl = (el) => {
    if (total >= PRIORITY_SECTION_MAX_LENGTH) return;
    const outer = $.html(el) || '';
    if (!outer || seen.has(outer)) return;
    seen.add(outer);
    parts.push(outer);
    total += outer.length;
  };

  $('footer, header').each((_, el) => pushEl(el));
  $('[class], [id]').each((_, el) => {
    if (total >= PRIORITY_SECTION_MAX_LENGTH) return;
    const cls = ($(el).attr('class') || '').toLowerCase();
    const id = ($(el).attr('id') || '').toLowerCase();
    if (PRIORITY_SECTION_CLASS_ID_PATTERN.test(cls) || PRIORITY_SECTION_CLASS_ID_PATTERN.test(id)) {
      pushEl(el);
    }
  });

  return parts.join('\n');
}

export function sanitizeHtmlForExtraction(html) {
  if (!html) return '';
  let cleaned = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    // Third-party chat/help-desk/tracking/booking widgets removed BEFORE any
    // phone/email regex or cheerio pass sees the page — see WIDGET_BLACKLIST
    // comment above. This must run before the length cap below so a widget
    // block near the top of a page can't push a store's real footer past
    // the cap.
    .replace(WIDGET_IFRAME_REGEX, ' ')
    .replace(WIDGET_CLASS_ID_REGEX, ' ')
    .replace(ASSET_URL_REGEX, ' ');

  if (cleaned.length > MAX_EXTRACTION_LENGTH) {
    // The footer (and other contact-relevant sections) is exactly the kind
    // of content that tends to sit at the END of a big document and get
    // sliced off by a naive truncation. Pull it out first and re-append it
    // so it's ALWAYS present for extraction, regardless of overall page size.
    const preserved = extractPrioritySectionsForPreservation(cleaned);
    cleaned = cleaned.slice(0, MAX_EXTRACTION_LENGTH);
    if (preserved) cleaned = `${cleaned}\n${preserved}`;
  }
  return cleaned;
}

// --------------------------- EMAIL EXTRACTION ---------------------------

// Practical email regex: local-part restricted to characters real addresses actually use
// (letters, digits, dot, underscore, percent, plus, hyphen). The old regex allowed technically
// RFC-legal characters like "/", "!", "#", "=", "?", "^", "`", "{", "|", "}", "~" which almost
// never appear in real emails but DO appear in URLs/inline JS, causing junk matches such as
// fragments containing "//" to be picked up from asset paths or script blobs.
const EMAIL_REGEX = /[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]*[a-zA-Z0-9])?@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+/g;

// File extensions / junk domains commonly falsely matched as "emails" in asset URLs
const EMAIL_JUNK_PATTERNS = [
  /\.(png|jpe?g|gif|svg|webp|css|js|json|woff2?|ttf|eot|mp4|ico|pdf)$/i,
  /\/\//, // any leftover slashes mean it was sliced out of a URL/script, not a real address
  /sentry\.io$/i,
  /wixpress\.com$/i,
  /schema\.org$/i,
  /w3\.org$/i,
  /example\.com$/i,
  /godaddy\.com$/i,
  /shopify(cdn)?\.com$/i,
  /google(apis)?\.com$/i,
  /gstatic\.com$/i,
  /sample@/i,
  /^(no-?reply|donotreply)@/i,
  /\.(png|jpg|jpeg|gif|webp)@/i, // e.g. image@2x.png style false hits
  // Obvious placeholder/dummy values that slip through the character-level
  // regex ("xxx@xxx.xxx" is a syntactically valid-looking email, but it's a
  // literal placeholder some themes leave in an unfilled form/template field).
  /^x+@x+\.x+$/i,
  /^(test|foo|bar|dummy|placeholder|your-?name|your-?email|name|email)@/i,
];

// A real public email domain's final label (the TLD) is always alphabetic —
// "com", "co.uk", "shop", etc. — never purely numeric. Version strings from
// bundled vendor CSS/JS that leak past the earlier script/style stripping
// (e.g. a "/*! normalize.css v8.0.1 */" banner comment, or an npm package
// name like "slick-carousel@1.8.1" sitting in a sourcemap/license comment)
// are syntactically valid "word@word.word.word" shapes that the character
// -level EMAIL_REGEX above happily matches, but their final segment is a
// bare version number ("1", "0", "1") rather than a real TLD. Rejecting any
// candidate whose last dot-segment isn't alphabetic (letters only, 2+ chars)
// filters these out without needing a hardcoded list of package names.
export function hasValidEmailTld(email) {
  const domain = String(email).split('@')[1] || '';
  const lastLabel = domain.split('.').pop() || '';
  return /^[a-zA-Z]{2,}$/.test(lastLabel);
}

/**
 * Extracts all plausible email addresses from raw HTML text (including scripts, JSON-LD, meta tags).
 * Returns a deduped, filtered, prioritized list where the most "primary" business email is first.
 */
export function extractEmails(html) {
  if (!html) return [];

  const $ = getCheerioDoc(html);

  // Gather text from: mailto links, full raw HTML, meta tags, JSON-LD scripts, inline scripts
  const sources = [];

  $('a[href^="mailto:"]').each((_, el) => {
    const href = $(el).attr('href') || '';
    sources.push(href.replace('mailto:', '').split('?')[0]);
  });

  sources.push(html); // covers footer/header/contact/hidden elements/inline scripts/JSON-LD/meta by brute force

  const found = new Set();
  for (const src of sources) {
    const matches = src.match(EMAIL_REGEX);
    if (matches) {
      matches.forEach((m) => found.add(m.trim().toLowerCase()));
    }
  }

  let emails = Array.from(found).filter((email) => {
    if (email.length > 254) return false;
    if (!hasValidEmailTld(email)) return false;
    return !EMAIL_JUNK_PATTERNS.some((pattern) => pattern.test(email));
  });

  // Prioritize business-sounding addresses: info@, contact@, support@, sales@, hello@ before random ones
  const priorityPrefixes = ['info@', 'contact@', 'support@', 'sales@', 'hello@', 'help@', 'shop@', 'orders@'];
  emails.sort((a, b) => {
    const aPriority = priorityPrefixes.findIndex((p) => a.startsWith(p));
    const bPriority = priorityPrefixes.findIndex((p) => b.startsWith(p));
    const aScore = aPriority === -1 ? 999 : aPriority;
    const bScore = bPriority === -1 ? 999 : bPriority;
    return aScore - bScore;
  });

  return emails;
}

export function extractPrimaryEmail(html) {
  const emails = extractEmails(html);
  return emails.length > 0 ? emails[0] : null;
}

/**
 * STRICT counterpart to extractEmails()/extractPrimaryEmail(): only
 * `mailto:` links count — the brute-force "scan literally every string in
 * the page that matches an email regex" pass (which also runs over inline
 * scripts, JSON-LD, hidden elements, etc.) is skipped. Used as a "double
 * check" on weak/last-resort pages (privacy-policy, terms, and similar
 * boilerplate) the same way extractPrimaryPhoneStrict() is: a mailto: link
 * is something the page author deliberately put there as a contact method,
 * whereas a bare "x@y.z"-shaped string sitting anywhere in a privacy-policy
 * page's boilerplate text is very often an unrelated app-vendor/compliance
 * contact that has nothing to do with the store itself.
 */
export function extractPrimaryEmailStrict(html) {
  if (!html) return null;
  let $;
  try {
    $ = getCheerioDoc(html);
  } catch {
    return null;
  }

  const found = [];
  $('a[href^="mailto:"]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const addr = href.replace('mailto:', '').split('?')[0].trim().toLowerCase();
    if (addr) found.push(addr);
  });

  const valid = found.filter((email) => {
    if (!EMAIL_REGEX.test(email)) return false;
    EMAIL_REGEX.lastIndex = 0;
    if (email.length > 254) return false;
    if (!hasValidEmailTld(email)) return false;
    return !EMAIL_JUNK_PATTERNS.some((pattern) => pattern.test(email));
  });

  if (valid.length === 0) return null;

  const priorityPrefixes = ['info@', 'contact@', 'support@', 'sales@', 'hello@', 'help@', 'shop@', 'orders@'];
  valid.sort((a, b) => {
    const aPriority = priorityPrefixes.findIndex((p) => a.startsWith(p));
    const bPriority = priorityPrefixes.findIndex((p) => b.startsWith(p));
    const aScore = aPriority === -1 ? 999 : aPriority;
    const bScore = bPriority === -1 ? 999 : bPriority;
    return aScore - bScore;
  });

  return valid[0];
}

/** True if the given email address is a gmail.com address. */
export function isGmailAddress(email) {
  return Boolean(email) && /@gmail\.com$/i.test(String(email).trim());
}

/**
 * Extracts the first gmail.com address found in HTML, if any. Used to check
 * the store's own linked Facebook Page for a gmail.com contact address —
 * a gmail.com address is preferred over other business emails when present.
 */
export function extractGmailAddress(html) {
  const emails = extractEmails(html);
  return emails.find((e) => isGmailAddress(e)) || null;
}

// --------------------------- PHONE EXTRACTION ---------------------------

let callingCodeToIsoCache = null;

// Several calling codes are shared by more than one ISO country (NANP's "+1"
// alone covers 25 territories; "+7" covers Russia AND Kazakhstan). Without
// this override, buildCallingCodeMap() below picks whichever territory's ISO
// code happens to sort first ALPHABETICALLY — which silently resolved "+1"
// to "AG" (Antigua and Barbuda) instead of "US", and would resolve "+7" to
// "KZ" (Kazakhstan) instead of "RU". That wrong ISO is then used as the
// default-region hint for Strategy B in tryParseValidPhone() (a store's
// number written in plain national format with NO "+"/"00" prefix at all —
// extremely common, e.g. "(978) 465-6976" or "714-698-5777") — Antigua's
// numbering plan only recognizes its own local area code, so a completely
// valid, real US number in that format was being rejected as invalid and the
// store reported as "Not found" even though the number was right there on
// the page. Numbers already written WITH an explicit "+1"/"tel:+1..." prefix
// were NOT affected (those validate off the digits themselves, independent
// of this hint), which is why the bug only ever showed up on some stores
// and not others searched in the very same batch.
const CALLING_CODE_ISO_OVERRIDES = {
  1: 'US', // was resolving to "AG" (Antigua and Barbuda)
  7: 'RU', // was resolving to "KZ" (Kazakhstan)
};

function buildCallingCodeMap() {
  if (callingCodeToIsoCache) return callingCodeToIsoCache;
  const map = new Map();
  const allCountries = getCountries();
  for (const country of allCountries) {
    try {
      const code = getCountryCallingCode(country);
      if (!map.has(code)) map.set(code, country); // first match wins (e.g. "44" -> "GB")
    } catch {
      // ignore countries without a calling code
    }
  }
  for (const [code, preferredIso] of Object.entries(CALLING_CODE_ISO_OVERRIDES)) {
    if (allCountries.includes(preferredIso)) map.set(String(code), preferredIso);
  }
  callingCodeToIsoCache = map;
  return map;
}

/**
 * Resolves an ISO 3166-1 alpha-2 country code from a calling code like "+1", "+44", "+92"
 */
export function isoFromCallingCode(countryCodeInput) {
  const digits = String(countryCodeInput).replace(/[^\d]/g, '');
  const map = buildCallingCodeMap();
  return map.get(digits) || null;
}

// --------------------------- FOOTER / CONTACT-SECTION EXTRACTION ---------------------------

/**
 * Isolates the footer section(s) of a page using cheerio. Covers the semantic
 * <footer> tag as well as common class/id naming patterns (case-insensitive),
 * e.g. <div class="Footer">, <div id="site-footer">, <div class="footer-contact">.
 * Used so callers can search the footer specifically (where store phone numbers
 * are usually placed) before falling back to scanning the whole page.
 */
export function extractFooterHtml(html) {
  if (!html) return '';

  const $ = getCheerioDoc(html);
  const parts = [];

  $('footer').each((_, el) => parts.push($.html(el) || ''));

  $('[class], [id]').each((_, el) => {
    const cls = ($(el).attr('class') || '').toLowerCase();
    const id = ($(el).attr('id') || '').toLowerCase();
    if (cls.includes('footer') || id.includes('footer')) {
      parts.push($.html(el) || '');
    }
  });

  return parts.join('\n');
}

// Matches the semantic <header> tag plus the class/id names Shopify themes
// commonly use for the top-of-page bar/nav where a store's phone number is
// often shown as soon as the site opens: a topbar/announcement bar above
// the logo ("Call us: 0800 ..."), or a number printed directly in the nav
// itself. Deliberately does NOT match a bare "nav" substring on its own
// (too broad — would also catch unrelated sidebar/breadcrumb nav blocks),
// only these specific header-area naming patterns.
const HEADER_SECTION_CLASS_ID_PATTERN = /\bheader\b|\bnavbar\b|top-?bar|announcement-?bar|utility-?bar|site-?header/i;

/**
 * Isolates the header/navbar/top-bar section(s) of a page using cheerio —
 * the counterpart to extractFooterHtml() above. Covers the semantic
 * <header> tag as well as topbar/announcement-bar/navbar class-or-id
 * patterns. This is where a store's phone number is very often displayed
 * the instant the site opens (a "Call us: ..." strip above the logo, or a
 * number printed directly in the nav), so it's checked with the SAME
 * priority as the footer — see the step 1 / step 1a ordering in
 * storeScraper.js.
 */
export function extractHeaderHtml(html) {
  if (!html) return '';

  const $ = getCheerioDoc(html);
  const parts = [];
  const seen = new Set();
  const push = (el) => {
    const outer = $.html(el) || '';
    if (outer && !seen.has(outer)) {
      seen.add(outer);
      parts.push(outer);
    }
  };

  $('header').each((_, el) => push(el));

  $('[class], [id]').each((_, el) => {
    const cls = ($(el).attr('class') || '').toLowerCase();
    const id = ($(el).attr('id') || '').toLowerCase();
    if (HEADER_SECTION_CLASS_ID_PATTERN.test(cls) || HEADER_SECTION_CLASS_ID_PATTERN.test(id)) {
      push(el);
    }
  });

  return parts.join('\n');
}

// Matches the class/id fingerprints Shopify apps/themes commonly use for a
// floating/sticky "click-to-call" or "call us now" button — the kind of
// widget that sits fixed in a corner of the screen (often near the
// header/logo area) rather than living inside the semantic <header> or
// <footer> tag, so extractHeaderHtml()/extractFooterHtml() above don't catch
// it on their own.
const FLOATING_CALL_CLASS_ID_PATTERN = /float(?:ing)?[-_]?call|click[-_]?to[-_]?call|call[-_]?now|call[-_]?us[-_]?(?:btn|button)?|call[-_]?(?:btn|button)|phone[-_]?(?:float|widget|bubble|fab)|sticky[-_]?(?:call|phone)|quick[-_]?call|cta[-_]?call/i;

/**
 * Isolates a store's floating/sticky call-button widget, wherever it sits
 * in the page (it's frequently a direct child of <body>, not inside
 * <header>/<footer>, since it's positioned with CSS to float over the
 * whole page). Two ways an element qualifies:
 *   1) its class/id matches a known floating-call-button naming pattern, or
 *   2) it directly contains a tel: link — a floating call button is, by
 *      definition, built around a tel: link, so this catches custom/
 *      unlabelled widgets the naming pattern above would miss.
 * This is checked at the SAME priority tier as the footer/header (see step
 * 1 in storeScraper.js) since it's exactly as store-authored/authentic as
 * either of those, just positioned differently on the page.
 */
export function extractFloatingCallHtml(html) {
  if (!html) return '';
  let $;
  try {
    $ = getCheerioDoc(html);
  } catch {
    return '';
  }

  const parts = [];
  const seen = new Set();
  const push = (el) => {
    const outer = $.html(el) || '';
    if (outer && !seen.has(outer) && outer.length < 5000) {
      seen.add(outer);
      parts.push(outer);
    }
  };

  $('[class], [id]').each((_, el) => {
    const cls = ($(el).attr('class') || '').toLowerCase();
    const id = ($(el).attr('id') || '').toLowerCase();
    if (FLOATING_CALL_CLASS_ID_PATTERN.test(cls) || FLOATING_CALL_CLASS_ID_PATTERN.test(id)) {
      push(el);
    }
  });

  $('a[href^="tel:"]').each((_, el) => {
    // Grab the link itself plus its immediate parent for a little context
    // (e.g. a wrapping <span>/<div> that carries the visible label), not
    // the whole page.
    const parent = $(el).parent();
    push(parent && parent.length ? parent.get(0) : el);
  });

  return parts.join('\n');
}

/**
 * Wider than extractFooterHtml(): pulls the footer AND header AND any
 * element whose class/id reads like a contact/address block ("contact",
 * "address", "store-info", "contact-info", "get-in-touch", ...). This is
 * the section extractPhones() now scans FIRST, before it ever falls back to
 * the whole page — see the priority-first logic in extractPhones() below.
 */
export function extractPriorityContactHtml(html) {
  if (!html) return '';
  let $;
  try {
    $ = getCheerioDoc(html);
  } catch {
    return '';
  }

  const parts = [];
  const seen = new Set();
  const pushEl = (el) => {
    const outer = $.html(el) || '';
    if (outer && !seen.has(outer)) {
      seen.add(outer);
      parts.push(outer);
    }
  };

  $('footer, header').each((_, el) => pushEl(el));
  $('[class], [id]').each((_, el) => {
    const cls = ($(el).attr('class') || '').toLowerCase();
    const id = ($(el).attr('id') || '').toLowerCase();
    if (PRIORITY_SECTION_CLASS_ID_PATTERN.test(cls) || PRIORITY_SECTION_CLASS_ID_PATTERN.test(id)) {
      pushEl(el);
    }
  });

  return parts.join('\n');
}

/**
 * Strips HTML tags/scripts/styles down to raw visible+hidden text content,
 * while also keeping raw HTML for regex-based fallback (covers JSON-LD, data attributes, comments).
 *
 * IMPORTANT: URLs (src/href/srcset attribute values, and any bare
 * https?:// links) are stripped out of the raw-HTML portion before it's
 * used for phone scanning. Image/asset URLs routinely contain long digit
 * runs that have nothing to do with a phone number — Shopify CDN
 * cache-busting version numbers (e.g. "?v=1743002604"), checkout tokens,
 * image dimensions, tracking IDs — and some of these digit runs
 * coincidentally form a SYNTACTICALLY VALID phone number for the target
 * country (e.g. "1743" is a real UK area code), which used to make
 * extractPhones() report a fake number pulled straight out of an <img> tag
 * instead of the store's real one. tel: links are already captured
 * separately and explicitly in extractPhones() step 1 before this function
 * is ever called, so stripping URLs here only removes noise, never a
 * legitimate source of a phone number.
 */
function htmlToSearchableText(html) {
  const $ = getCheerioDoc(html);
  // Remove nothing - we WANT hidden elements, scripts, JSON-LD, meta tags included.
  const bodyText = $.root().text();
  const htmlWithoutUrls = html
    // <meta ...> tags entirely — their content="..." values are Shopify
    // technical fields (checkout-api-token, digital-wallet id, etc.), never
    // a customer-facing phone number, and content= wasn't covered by the
    // src/href/srcset stripping below.
    .replace(/<meta\b[^>]*>/gi, ' ')
    .replace(/https?:\/\/[^\s"'<>)]+/gi, ' ')
    .replace(/\b(?:src|href|srcset|data-[\w-]+)\s*=\s*"[^"]*"/gi, ' ')
    .replace(/\b(?:src|href|srcset|data-[\w-]+)\s*=\s*'[^']*'/gi, ' ')
    // id/class/style attribute VALUES (not the elements themselves) — these
    // routinely carry Shopify's own generated ids (section/template ids,
    // often built from a timestamp) and inline background-image styles,
    // never a real phone number.
    .replace(/\b(?:id|class|style)\s*=\s*"[^"]*"/gi, ' ')
    .replace(/\b(?:id|class|style)\s*=\s*'[^']*'/gi, ' ');
  return `${bodyText}\n${htmlWithoutUrls}`;
}

/**
 * Attempts to turn a raw string into a confirmed, VALID phone number for the
 * requested calling code. Every candidate — whether from a tel: link or the
 * regex fallback — must pass this check. This is what prevents unrelated digit
 * strings (tracking IDs, analytics codes, variant/order numbers, prices) that
 * merely start with the right calling code from being reported as if they
 * were a real, authentic phone number.
 *
 * NOTE: we match on the numeric calling code (e.g. "1"), NOT a single ISO
 * country. Calling codes like +1 are shared by many countries (US, Canada,
 * and a dozen+ Caribbean nations under the NANP) — requiring an exact ISO
 * match would wrongly reject a genuine US number just because the helper
 * happened to resolve "+1" to a different NANP member country.
 *
 * IMPORTANT: a store is not required to write its own number in international
 * "+44"/"+1" form. Plenty of real, authentic numbers show up as a bare
 * national-format string — in a tel: href, in a footer line, in a "Get in
 * touch" block — with no country code at all (e.g. "020 7946 0958" for a UK
 * store, or "(415) 555-2671" for a US store). Rejecting those just because
 * they lack a "+" prefix was throwing away genuine numbers. So we try two
 * strategies below, and both still go through full libphonenumber validation
 * — nothing is ever accepted just because it "looks like" a number.
 */
// Collapses internal whitespace runs (newlines/tabs/multiple spaces that can
// creep in from how the text was pulled off the page) down to single spaces,
// WITHOUT touching any other character. This is used only for the raw
// DISPLAY string returned to the caller — it never affects what actually
// gets validated (that still runs on the untouched rawTrimmed value).
function cleanRawDisplay(raw) {
  return String(raw).trim().replace(/\s+/g, ' ');
}

/**
 * Same validation as before, but now returns BOTH the confirmed-valid E.164
 * form (kept internally for country-code matching / dedup, unchanged) AND
 * the original, as-written-on-the-page string (raw display) so the UI/export
 * can show the number exactly the way the store itself formatted it — e.g.
 * "+44 (0) 7770 240463" instead of a normalized "+447770240463". Search/
 * matching behavior is completely unaffected: every acceptance rule below
 * (calling-code check, libphonenumber validation, etc.) is identical to
 * before — only what's returned for display has changed.
 */
// Real phone numbers, however they're formatted, only ever use this
// character set (digits, leading +, spaces, parens, dot/dash separators,
// and an "x"/"#" extension marker). If a raw candidate — even one that
// technically validates via libphonenumber once non-digits are stripped —
// contains anything outside this set, it's not a real phone number as
// written; it's some other kind of data (a JSON-LD field holding the wrong
// value, a stitched-together fragment, etc.) that merely happens to embed a
// digit run libphonenumber accepts. This guard runs BEFORE validation so
// junk like "177 204 177 / 1" (seen coming out of a store's own malformed
// JSON-LD telephone field) is rejected outright instead of being reported.
const PHONE_RAW_CHARSET_REGEX = /^[+\d\s().\-x#]+$/i;

// A candidate whose digits, read as a Unix timestamp (seconds OR
// milliseconds), land within this many seconds of right now is almost
// certainly NOT a real phone number — it's a cache-busting asset version,
// a JWT exp/nbf claim, a checkout/session token, or a Shopify section/
// template id, all of which Shopify embeds directly in HTML attributes
// (meta content=, id=, class=, style=) that aren't URLs and so were never
// covered by the src/href/srcset stripping. These get scanned as plain
// text like anything else, and some of them coincidentally satisfy
// libphonenumber's national-format validation for whatever country is
// being searched (e.g. current-day timestamps starting "1786..." read as
// UK Stirling's 01786 area code). A genuine phone number matching the
// live timestamp this closely is astronomically unlikely, so this is a
// safe, targeted rejection rather than a guess.
// Kept intentionally tight: this only needs to catch a token/timestamp that
// was generated live, right around the moment the page was fetched (a JWT
// nbf/exp claim, a per-request cache key, etc.), which will always sit
// within seconds of "now". A wide window would risk rejecting genuine phone
// numbers whose area code digits simply happen to numerically resemble
// today's date (e.g. UK's Stirling 01786 area code vs. 2026's epoch
// seconds both starting "1786") — that's a coincidence of the CURRENT
// YEAR, not of a specific moment, so only a tight window safely tells the
// two apart.
const TIMESTAMP_PLAUSIBILITY_WINDOW_SECONDS = 300; // 5 minutes
function looksLikeLiveTimestamp(digitsOnly) {
  if (!digitsOnly || digitsOnly.length < 9 || digitsOnly.length > 13) return false;
  const value = Number(digitsOnly);
  if (!Number.isFinite(value)) return false;
  const nowSeconds = Math.floor(Date.now() / 1000);
  const nowMillis = Date.now();
  const withinSeconds = Math.abs(value - nowSeconds) <= TIMESTAMP_PLAUSIBILITY_WINDOW_SECONDS;
  const withinMillis = Math.abs(value - nowMillis) <= TIMESTAMP_PLAUSIBILITY_WINDOW_SECONDS * 1000;
  return withinSeconds || withinMillis;
}

function tryParseValidPhone(raw, iso, digits) {
  if (!raw) return null;
  const rawTrimmed = String(raw).trim();
  if (!rawTrimmed) return null;
  if (!PHONE_RAW_CHARSET_REGEX.test(rawTrimmed)) return null;
  const rawDisplay = cleanRawDisplay(rawTrimmed);

  // Strategy A: the string already carries an explicit country/calling code
  // — "+44...", "0044...", OR (ONLY for calling codes of 2+ digits, e.g.
  // "44", "92", "91") just a bare calling code with no "+"/"00" at all, e.g.
  // "44 1234 567890", "44 4795630493" — plenty of stores write UK/PK/IN-style
  // numbers this third way. This is intentionally NOT extended to
  // single-digit calling codes (US/Canada "1", Russia/Kazakhstan "7"):
  // a single digit like "1" is a common leading digit in order numbers,
  // tracking codes, and prices, so treating any bare "1..." as a country
  // code would create false positives that never existed before. For those
  // countries we keep requiring an explicit "+"/"00" prefix, exactly as
  // before.
  let intlCandidate = rawTrimmed.replace(/[^\d+]/g, '');
  if (intlCandidate.startsWith('00')) intlCandidate = `+${intlCandidate.slice(2)}`;
  else if (
    !intlCandidate.startsWith('+') &&
    digits &&
    digits.length >= 2 &&
    intlCandidate.startsWith(digits)
  ) {
    intlCandidate = `+${intlCandidate}`;
  }
  if (intlCandidate.startsWith('+')) {
    const numberDigitsOnly = intlCandidate.replace(/\D/g, '');
    if (numberDigitsOnly.length >= 8 && numberDigitsOnly.length <= 15 && numberDigitsOnly.startsWith(digits)) {
      try {
        const parsed = parsePhoneNumberFromString(intlCandidate, iso || undefined);
        if (
          parsed &&
          parsed.isValid() &&
          parsed.countryCallingCode === digits &&
          !looksLikeLiveTimestamp(parsed.nationalNumber)
        ) {
          // e164 stays confirmed-valid E.164 (e.g. +14156623421) for internal
          // matching/dedup; raw is the original as-written string for display.
          return { e164: parsed.number, raw: rawDisplay };
        }
      } catch {
        // fall through and still try the national-format strategy below
      }
    }
  }

  // Strategy B: no country/calling code present at all — a plain national
  // number. Hand the raw string to libphonenumber with the target country as
  // the default region; it does its own robust parsing of spaces/dots/dashes/
  // parentheses, so we don't need to pre-clean it ourselves. This is what
  // makes tel: hrefs and footer text written in purely local format ("020
  // 7946 0958", "07123 456789") get picked up instead of silently dropped.
  if (iso) {
    try {
      const parsedNational = parsePhoneNumberFromString(rawTrimmed, iso);
      if (
        parsedNational &&
        parsedNational.isValid() &&
        parsedNational.countryCallingCode === digits &&
        !looksLikeLiveTimestamp(parsedNational.nationalNumber)
      ) {
        // still a confirmed-valid, authentic number — raw stays the original national-format string
        return { e164: parsedNational.number, raw: rawDisplay };
      }
    } catch {
      // not a valid national number for this country either — reject below
    }
  }

  return null;
}

// Full/multi-word labels a store typically prints right next to its own
// phone number ("Phone:", "Telephone", "Tel:", "Call us", "Mobile",
// "Fax:", "Hotline", "WhatsApp us", "Tél", "Telefon", ...). Hoisted to
// module scope (rather than declared inline inside extractPhones) so both
// the extraction pipeline below AND hasPhoneEvidence() can reuse the exact
// same pattern. Because both are `g`-flagged and used with .exec()/.test(),
// every call site MUST reset `.lastIndex = 0` immediately before use.
// FIX: "call"/"ring"/"phone" as BARE labels (not just "call us"/"ring us")
// are now included. The old pattern only matched "call"/"text" when
// immediately followed by "us" (e.g. "call us on ..."), so extremely
// common real-world phrasing like "please call +44 7395 117921 or email
// us at ..." — where the label and the "us" are separated by the number
// itself, or "us" is attached to a DIFFERENT clause entirely — never
// matched at all. That meant a page's number could be missed by the
// labeled pass, and — more importantly — hasPhoneEvidence() (which reuses
// this same regex) could wrongly conclude a page has NO phone evidence at
// all, even though a human reading the page sees the number right next to
// the word "call". Bare "call"/"ring"/"phone" alone (with a colon/dash or
// just whitespace before the digits) is now also accepted as a label.
const LABELED_PHONE_REGEX = /(?:phone(?:\s*number)?|telephone|tel(?:ephone)?|t[ée]l(?:[ée]phone)?|telefon|mob(?:ile)?|cell(?:\s*phone)?|whatsapp(?:\s*(?:us|number))?|message\s+us\s+on|(?:call|text|ring)(?:\s+(?:or|\/)\s+\w+)?\s*us|please\s+call|(?:call|ring|dial)(?:\s+us)?|give\s+us\s+a\s+call|dial|reach\s+us(?:\s+at)?|fax(?:\s*number)?|ph\.?|contact(?:\s*(?:no\.?|number|us(?:\s+at)?))|direct(?:\s*line)?|office(?:\s*(?:phone|line))?|landline|hotline|helpline|support\s*line|customer\s*(?:service|care|support)|sms|text|sales(?:\s*(?:team|inquiries|enquiries))?|booking|reservations?(?:\s*line)?|orders?(?:\s*line)?|(?:general\s*)?(?:enquiries|inquiries)|24\s*\/\s*7|24\s*hours?)\s*[:\-]?\s*([+\d][\d\s().\-]{5,20}\d)/gi;

// Short, case-sensitive footer abbreviations: "T:", "P:", "M:" — only
// matched when the letter is immediately followed by a colon (no space)
// and then a phone-looking digit run, which is how these actually appear
// in real footers ("T: +44 20 7946 0958"). This tight shape is what keeps
// them from colliding with unrelated abbreviations elsewhere in the page.
const SHORT_LABEL_PHONE_REGEX = /\b([TPM]):\s*([+\d][\d\s().\-]{5,20}\d)/g;

// Words/symbols that show up next to product/order/pricing digit runs, not
// phone numbers. If a fallback-regex candidate (steps 4-5, which have no
// explicit "Phone:"-style label to anchor on) sits right next to one of
// these, it's almost certainly a SKU, order/qty/price figure, tracking
// number, or similar — not a phone number — and gets rejected before it
// ever reaches libphonenumber validation.
const NEGATIVE_CONTEXT_REGEX = /\b(?:sku|order\s*#|order\s*no\.?|qty|quantity|item\s*#|item\s*no\.?|price|barcode|upc|isbn|ref(?:erence)?\s*#|invoice|tracking\s*#|tracking\s*no\.?|variant|product\s*id|weight|size|colou?r)\b|[$£€]/i;
const NEGATIVE_CONTEXT_WINDOW = 25; // chars of context checked on each side of a candidate match

function hasNegativeContext(text, index, matchLength) {
  const start = Math.max(0, index - NEGATIVE_CONTEXT_WINDOW);
  const end = Math.min(text.length, index + matchLength + NEGATIVE_CONTEXT_WINDOW);
  return NEGATIVE_CONTEXT_REGEX.test(text.slice(start, end));
}

// A fallback-regex match with fewer real digits than this is too short to
// plausibly be a phone number on its own (steps 4-5 only — tel: links and
// label-anchored matches in steps 1-2 are already implicitly trustworthy
// enough not to need this extra gate, and still go through full
// libphonenumber validation regardless).
const MIN_FALLBACK_PHONE_DIGITS = 8;

/**
 * Recursively walks a parsed JSON-LD object/array looking for any
 * schema.org `telephone` field (Organization, LocalBusiness, ContactPoint,
 * Corporation, etc. all use the same property name). JSON-LD blocks are
 * frequently nested — a top-level Organization can carry a `contactPoint`
 * array, each entry of which has its own `telephone` — so a flat/shallow
 * lookup misses real numbers. This recurses through every array item and
 * every object value so no depth of nesting is missed.
 *
 * NOTE: this only *collects candidate strings*, it never validates them —
 * every value pushed here still goes through tryParseValidPhone() exactly
 * like every other source (tel:, labeled text, regex fallback), so a
 * malformed/junk `telephone` field in someone's schema markup can never
 * itself become a false positive.
 */
function findTelephonesInJsonLd(data, results = []) {
  if (!data) return results;

  if (Array.isArray(data)) {
    for (const item of data) findTelephonesInJsonLd(item, results);
    return results;
  }

  if (typeof data === 'object') {
    // schema.org's `telephone` property is used verbatim across Organization,
    // LocalBusiness, ContactPoint, Person, etc. Also accept `telephoneNumber`
    // — a small number of real-world sites use this non-standard variant.
    if (typeof data.telephone === 'string') results.push(data.telephone);
    if (typeof data.telephoneNumber === 'string') results.push(data.telephoneNumber);

    for (const value of Object.values(data)) {
      findTelephonesInJsonLd(value, results);
    }
  }

  return results;
}

/**
 * Extracts phone candidates from every <script type="application/ld+json">
 * block on the page via a real JSON.parse + recursive `telephone` walk,
 * rather than relying on the generic brute-force text/regex scan (step 4-5
 * below) to happen to catch it. This matters because:
 *
 *   - schema.org `telephone` is a structured, high-confidence signal — the
 *     store is explicitly declaring this as ITS phone number, not just
 *     printing a number somewhere on the page.
 *   - the value inside JSON-LD can be formatted in ways the plain-text
 *     regex fallbacks don't expect (e.g. no visible whitespace at all,
 *     unusual grouping, or sitting inside deeply nested contactPoint/
 *     address objects that never render as visible text), so the brute
 *     -force text scan can legitimately miss it even though it's sitting
 *     right there in the markup.
 *
 * A single page can carry multiple <script type="application/ld+json">
 * blocks (Organization, BreadcrumbList, Product, etc.) — each is parsed
 * independently, and a syntax error in one block never breaks extraction
 * from the others.
 */
function extractJsonLdPhoneCandidates(html) {
  const candidates = [];
  if (!html) return candidates;

  try {
    const $ = getCheerioDoc(html);
    $('script[type="application/ld+json"]').each((_, el) => {
      const raw = $(el).contents().text();
      if (!raw || !raw.trim()) return;
      try {
        const data = JSON.parse(raw);
        findTelephonesInJsonLd(data, candidates);
      } catch (err) {
        // Malformed JSON-LD in this one block — skip it, but keep
        // processing any other JSON-LD blocks on the page.
        logger.debug('JSON-LD parse issue (skipping block):', err.message);
      }
    });
  } catch (err) {
    logger.debug('JSON-LD script scan issue:', err.message);
  }

  return candidates;
}

/**
 * Runs the actual step 1→5 extraction pipeline (tel: links, JSON-LD
 * telephone fields, labeled text, libphonenumber's own scanner, then the
 * two punctuation-aware regex fallbacks) against ONE given html/text scope.
 * Factored out of extractPhones() so the same pipeline can be run first
 * against a footer/contact-only scope, and only against the full page as a
 * fallback if that narrower scope came up empty — see extractPhones() below.
 */
// results is a Map keyed by confirmed-valid E.164 (so the same real number
// found twice in different raw spellings is still only counted/deduped
// once, exactly as the old Set-of-E.164 behaved) — but the VALUE stored is
// the original as-written raw display string, not the normalized E.164.
// Only the first-seen raw spelling for a given number is kept, which lines
// up with the existing priority order (tel: link > JSON-LD > labeled text >
// libphonenumber scan > regex fallback > national-only fallback) — whichever
// source finds a number first "wins" the display formatting, same as it
// already "won" for which number got reported at all.
function addPhoneResult(results, parsed) {
  if (!parsed) return;
  if (!results.has(parsed.e164)) results.set(parsed.e164, parsed.raw);
}

/**
 * Digits-only text pulled from the footer/header/priority-contact/
 * floating-call sections of a given html scope — used as the "did a human
 * visitor actually see this number anywhere?" check for a JSON-LD-only
 * phone candidate (see isJsonLdPhoneCorroborated() below). A JSON-LD
 * <script> block is invisible on the rendered page, so on its own it only
 * proves the SITE OWNER typed this number into their theme/SEO settings
 * somewhere — not that it's genuinely the business's contact number rather
 * than, say, a third-party app/widget's own schema markup that happened to
 * slip past sanitizeHtmlForExtraction's blacklist.
 */
function getVisibleContactDigits(html) {
  if (!html) return '';
  const sections = [
    extractFooterHtml(html),
    extractHeaderHtml(html),
    extractPriorityContactHtml(html),
    extractFloatingCallHtml(html),
  ].join('\n');
  return htmlToSearchableText(sections).replace(/\D/g, '');
}

/**
 * A JSON-LD `telephone` candidate is only trusted once it's cross-checked
 * against the page's own visible contact-area text — i.e. it also appears,
 * as plain digits, somewhere a real visitor could actually read it (footer,
 * header/navbar, a contact/address block, or a floating call button).
 * Without this, a hidden schema.org field with no visible counterpart gets
 * reported as a confirmed number just because it happened to be *typed*
 * into the page's structured data somewhere — which may be the real
 * business number published only in SEO metadata (common and legitimate),
 * or may just as easily be an unrelated third-party app/widget's own
 * schema that slipped past the blacklist. Comparing on stripped digits
 * (not the raw string) means formatting differences — spaces, dashes,
 * parentheses, or the footer omitting/including the "+44" calling code —
 * don't cause a false negative.
 */
function isJsonLdPhoneCorroborated(parsed, digits, visibleDigits) {
  if (!parsed || !visibleDigits) return false;
  const e164Digits = parsed.e164.replace(/\D/g, '');
  const nationalDigits = digits && e164Digits.startsWith(digits) ? e164Digits.slice(digits.length) : e164Digits;
  if (nationalDigits.length < 6) return false; // too short to check without risking coincidental substring matches
  return visibleDigits.includes(nationalDigits);
}

/**
 * Removes <script>...</script> blocks entirely (unlike
 * sanitizeHtmlForExtraction, which only strips a few specific tags and
 * otherwise deliberately keeps script contents so the JSON-LD structured
 * parser can read them). Used ONLY to build the plain-text scan input for
 * steps 2-5 (label-aware match, libphonenumber's free-text scanner, regex
 * fallbacks) on a wide/unverified scope — those steps are meant to catch
 * numbers a visitor could actually read on the page. Without this, a
 * number sitting only inside a <script type="application/ld+json"> block
 * would get rejected by the JSON-LD corroboration check (see
 * isJsonLdPhoneCorroborated()) and then immediately slip back in anyway
 * via these later steps, since htmlToSearchableText() deliberately
 * includes raw script text for other reasons (finding tel:-less JS-set
 * values, etc.). The narrow/trusted footer-header-contact scope doesn't
 * use this — scripts embedded there are already within a trusted section.
 */
function stripScriptTags(html) {
  if (!html) return html;
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ');
}

function runPhoneExtractionSteps(html, iso, digits, opts = {}) {
  const { requireJsonLdCorroboration = false } = opts;
  const results = new Map();
  if (!html) return results;

  // 1) tel: links — highest confidence, the site explicitly marked this as its phone number
  try {
    const $ = getCheerioDoc(html);
    $('a[href^="tel:"]').each((_, el) => {
      const href = $(el).attr('href') || '';
      const raw = decodeURIComponent(href.replace(/^tel:/i, '').split('?')[0]);
      const parsed = tryParseValidPhone(raw, iso, digits);
      addPhoneResult(results, parsed);
    });
  } catch (err) {
    logger.debug('tel: link parse issue:', err.message);
  }

  // 1.5) JSON-LD structured `telephone` field — second-highest confidence,
  // right after an explicit tel: link. Runs against the SAME html scope
  // passed into this function (priority contact-section HTML first, full
  // page as fallback — see extractPhones() below), so a JSON-LD block sitting
  // in the footer/contact area is still preferred over one elsewhere on the
  // page, consistent with every other source in this pipeline.
  try {
    const jsonLdCandidates = extractJsonLdPhoneCandidates(html);
    if (jsonLdCandidates.length > 0) {
      // Only computed when there's actually a JSON-LD candidate to check,
      // and only when this call is scanning a WIDE/full-page scope (see
      // requireJsonLdCorroboration in extractPhones() below) — the
      // narrower footer/header/contact-only first pass already IS the
      // trusted visible-contact scope, so nothing extra to corroborate
      // against there.
      const visibleDigits = requireJsonLdCorroboration ? getVisibleContactDigits(html) : null;
      for (const raw of jsonLdCandidates) {
        const parsed = tryParseValidPhone(raw, iso, digits);
        if (!parsed) continue;
        if (requireJsonLdCorroboration && !isJsonLdPhoneCorroborated(parsed, digits, visibleDigits)) {
          logger.debug(
            `JSON-LD telephone "${raw}" found in structured data but not confirmed anywhere in the page's visible footer/header/contact text — skipping as unconfirmed.`
          );
          continue;
        }
        addPhoneResult(results, parsed);
      }
    }
  } catch (err) {
    logger.debug('JSON-LD telephone parse issue:', err.message);
  }

  // On the wide/unverified pass, exclude raw <script> text from here on —
  // otherwise a number that just got rejected above for having no visible
  // corroboration would immediately slip back in via the free-text scanner
  // or regex fallback below, since htmlToSearchableText() includes script
  // contents. The narrow/trusted footer-header-contact scope is untouched.
  const text = htmlToSearchableText(requireJsonLdCorroboration ? stripScriptTags(html) : html);

  // 2) Label-aware extraction — many stores print their number next to a
  // plain-text label with no tel: link at all. Every candidate captured
  // this way still goes through the same tryParseValidPhone validation as
  // everything else — the label just tells us where to look, it never
  // authenticates a number by itself.
  //
  // NOTE on icon-only labels (📞 emoji / SVG phone icon with no text at
  // all): there is no keyword to match in that case by definition. Those
  // numbers are still caught structurally — either via the tel: link in
  // step 1 (most icon-only designs still wire up a real tel: href even when
  // there's no visible label), or via the calling-code / national-format
  // regex fallbacks in steps 4-5 which don't depend on any label at all.
  LABELED_PHONE_REGEX.lastIndex = 0;
  let labelMatch;
  while ((labelMatch = LABELED_PHONE_REGEX.exec(text)) !== null) {
    const parsed = tryParseValidPhone(labelMatch[1], iso, digits);
    addPhoneResult(results, parsed);
  }

  // 2b) Short, case-sensitive footer abbreviations: "T:", "P:", "M:"
  SHORT_LABEL_PHONE_REGEX.lastIndex = 0;
  let shortLabelMatch;
  while ((shortLabelMatch = SHORT_LABEL_PHONE_REGEX.exec(text)) !== null) {
    const parsed = tryParseValidPhone(shortLabelMatch[2], iso, digits);
    addPhoneResult(results, parsed);
  }

  // 3) libphonenumber's own text scanner (already validates internally).
  // item.startsAt/endsAt give us the exact span of the ORIGINAL text that
  // libphonenumber matched, so we can report that as-written substring for
  // display instead of the normalized E.164 — same validation as before,
  // only the reported formatting changes.
  try {
    const found = findPhoneNumbersInText(text, iso || undefined);
    for (const item of found) {
      const num = item.number;
      if (!num) continue;
      if (!num.isValid()) continue;
      if (num.countryCallingCode !== digits) continue; // see NANP note above
      if (looksLikeLiveTimestamp(num.nationalNumber)) continue; // see live-timestamp note above
      const rawSpan = text.slice(item.startsAt, item.endsAt);
      addPhoneResult(results, { e164: num.number, raw: cleanRawDisplay(rawSpan) });
    }
  } catch (err) {
    logger.debug('libphonenumber parse issue:', err.message);
  }

  // 4) Regex fallback — only runs if nothing authentic was found yet.
  // Covers numbers written WITH an explicit calling code — "+44 1234
  // 567890", "0044 1234 567890", AND a bare calling code with no "+"/"00"
  // prefix at all, e.g. "44 1234 567890" or "44 4795630493" (very common in
  // footers). Every match must still pass tryParseValidPhone before being
  // accepted, PLUS a minimum real-digit-count gate and a negative-context
  // check (rejects candidates sitting next to "SKU"/"Order #"/"Qty"/price
  // symbols/etc, which is where this loose fallback used to pick up wrong
  // numbers from product/order blocks).
  if (results.size === 0) {
    const escapedDigits = digits.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const fallbackPatterns = [
      new RegExp(`(?:\\+|00)${escapedDigits}(?:[\\s.-]\\(?\\d{1,4}\\)?){2,5}[\\s.-]?\\d{2,4}`, 'g'),
    ];
    // Bare calling code with no "+"/"00" prefix at all (e.g. "44 1234
    // 567890") — only added for calling codes of 2+ digits. A single digit
    // like US/Canada's "1" is far too common as an ordinary leading digit in
    // prices/order numbers/tracking codes, so this pattern is deliberately
    // NOT applied there — that keeps existing US/Canada extraction exactly
    // as accurate as it already was.
    if (digits.length >= 2) {
      fallbackPatterns.push(new RegExp(`(?:^|[^\\d+])${escapedDigits}(?:[\\s.-]\\(?\\d{1,5}\\)?){1,5}`, 'g'));
    }
    for (const fallbackRegex of fallbackPatterns) {
      for (const m of text.matchAll(fallbackRegex)) {
        const raw = m[0];
        if (raw.replace(/\D/g, '').length < MIN_FALLBACK_PHONE_DIGITS) continue;
        if (hasNegativeContext(text, m.index, raw.length)) continue;
        const parsed = tryParseValidPhone(raw, iso, digits);
        addPhoneResult(results, parsed);
      }
    }
  }

  // 5) National-format-only fallback — a store is not required to publish
  // its number with a "+44"/"44" calling code at all, so if steps 1-4 (which
  // all expect an explicit country/calling code) found nothing, scan for
  // plain locally-formatted number patterns. Same minimum-digit-count +
  // negative-context guard as step 4, plus full libphonenumber validation
  // via tryParseValidPhone's national-format strategy still decides whether
  // each candidate is a real, authentic number for the target country.
  if (results.size === 0 && iso) {
    const nationalPatterns = [
      /\(?0?\d{2,5}\)?(?:[\s.-]\d{2,4}){2,4}/g, // grouped with separators, leading 0 optional
      /\b0\d{9,10}\b/g, // fully glued, no separators, leading trunk 0
    ];
    for (const nationalRegex of nationalPatterns) {
      for (const m of text.matchAll(nationalRegex)) {
        const raw = m[0];
        if (raw.replace(/\D/g, '').length < MIN_FALLBACK_PHONE_DIGITS) continue;
        if (hasNegativeContext(text, m.index, raw.length)) continue;
        const parsed = tryParseValidPhone(raw, iso, digits);
        addPhoneResult(results, parsed);
      }
    }
  }

  return results;
}

/**
 * STRICT pipeline: only tel: links, JSON-LD `telephone` fields, and
 * explicitly-labeled text ("Phone:", "Tel:", "Call us:", "T:", ...) count —
 * step 3 (libphonenumber's free-text scanner) and steps 4-5 (the
 * punctuation-aware regex fallbacks, which will happily match ANY
 * plausible-looking digit run with no label or tel: link nearby) are
 * skipped entirely. Used as a "double check" on weak/last-resort pages —
 * privacy-policy, terms-of-service, and similar boilerplate pages
 * frequently contain a phone number that has nothing to do with the store
 * itself (a GDPR/compliance-app vendor's own support line inserted by a
 * privacy-policy generator, a payment processor's number, etc.), and the
 * only way to trust a number found there is if the page structurally marks
 * it as a real, intentional phone number (a tel: href, structured data, or
 * an explicit "Phone:"/"Call us:" label) rather than a bare number that
 * merely happens to parse as valid.
 */
function runPhoneExtractionStepsStrict(html, iso, digits) {
  const results = new Map();
  if (!html) return results;

  try {
    const $ = getCheerioDoc(html);
    $('a[href^="tel:"]').each((_, el) => {
      const href = $(el).attr('href') || '';
      const raw = decodeURIComponent(href.replace(/^tel:/i, '').split('?')[0]);
      addPhoneResult(results, tryParseValidPhone(raw, iso, digits));
    });
  } catch (err) {
    logger.debug('[strict] tel: link parse issue:', err.message);
  }

  try {
    const jsonLdCandidates = extractJsonLdPhoneCandidates(html);
    if (jsonLdCandidates.length > 0) {
      // The strict pipeline is only ever used on wide/weak scopes (see the
      // doc comment above extractPrimaryPhoneStrict) — a JSON-LD number
      // always needs visible-contact-text corroboration here, same
      // reasoning as the full-page fallback pass in runPhoneExtractionSteps.
      const visibleDigits = getVisibleContactDigits(html);
      for (const raw of jsonLdCandidates) {
        const parsed = tryParseValidPhone(raw, iso, digits);
        if (!parsed) continue;
        if (!isJsonLdPhoneCorroborated(parsed, digits, visibleDigits)) {
          logger.debug(
            `[strict] JSON-LD telephone "${raw}" found in structured data but not confirmed anywhere in visible footer/header/contact text — skipping as unconfirmed.`
          );
          continue;
        }
        addPhoneResult(results, parsed);
      }
    }
  } catch (err) {
    logger.debug('[strict] JSON-LD telephone parse issue:', err.message);
  }

  // Always the wide/unverified scope here (see doc comment above) — strip
  // script content so a JSON-LD-only number that was just rejected above
  // can't slip back in via the label-aware text scan below.
  const text = htmlToSearchableText(stripScriptTags(html));

  LABELED_PHONE_REGEX.lastIndex = 0;
  let labelMatch;
  while ((labelMatch = LABELED_PHONE_REGEX.exec(text)) !== null) {
    addPhoneResult(results, tryParseValidPhone(labelMatch[1], iso, digits));
  }

  SHORT_LABEL_PHONE_REGEX.lastIndex = 0;
  let shortLabelMatch;
  while ((shortLabelMatch = SHORT_LABEL_PHONE_REGEX.exec(text)) !== null) {
    addPhoneResult(results, tryParseValidPhone(shortLabelMatch[2], iso, digits));
  }

  return results;
}

/**
 * Strict counterpart to extractPrimaryPhone() — see
 * runPhoneExtractionStepsStrict() above for exactly what's skipped and why.
 * Intended for weak/last-resort page scopes only (e.g. the combined
 * fallback scan in storeScraper.js step 6, which may include privacy-policy
 * or other boilerplate pages); the normal footer/header/contact/Facebook
 * scopes keep using the full extractPrimaryPhone() pipeline since they're
 * high-confidence enough already.
 */
export function extractPrimaryPhoneStrict(html, countryCodeInput) {
  if (!html || !countryCodeInput) return null;
  const iso = isoFromCallingCode(countryCodeInput);
  const digits = String(countryCodeInput).replace(/[^\d]/g, '');
  const results = runPhoneExtractionStepsStrict(html, iso, digits);
  const first = results.values().next();
  return first.done ? null : first.value;
}

/**
 * Extracts all valid phone numbers matching the given country calling code from HTML.
 *
 * PRIORITY ORDER (this is the main fix versus the old version): the footer
 * + header + any contact/address-like section is scanned FIRST via the full
 * step 1→5 pipeline above. Only if that narrower, high-confidence scope
 * comes up empty do we fall back to running the same pipeline against the
 * entire page. This is what keeps unrelated numbers elsewhere on the page —
 * a live-chat widget's own hotline, a courier-tracking embed, a
 * partner/affiliate badge — from ever outranking a store's real, published
 * business number, since those almost never live in the footer/contact
 * block (and the worst offenders are stripped out entirely upstream in
 * sanitizeHtmlForExtraction's widget blacklist anyway).
 */
export function extractPhones(html, countryCodeInput) {
  if (!html || !countryCodeInput) return [];

  const iso = isoFromCallingCode(countryCodeInput);
  const digits = String(countryCodeInput).replace(/[^\d]/g, '');

  // Returned array holds the as-written DISPLAY strings (e.g. "+44 (0) 7770
  // 240463"), not normalized E.164 — country-code matching/validation above
  // is completely unchanged, only what gets reported back has changed.
  const priorityHtml = extractPriorityContactHtml(html);
  if (priorityHtml && priorityHtml.trim()) {
    // No JSON-LD corroboration needed here — this scope IS the trusted
    // footer/header/contact area already.
    const priorityResults = runPhoneExtractionSteps(priorityHtml, iso, digits, { requireJsonLdCorroboration: false });
    if (priorityResults.size > 0) return Array.from(priorityResults.values());
  }

  // Full-page fallback: a JSON-LD `telephone` found only by scanning the
  // WHOLE page (not the footer/header/contact area) must also show up as
  // visible digits somewhere in that same page's contact area before it's
  // trusted — see isJsonLdPhoneCorroborated().
  const fullResults = runPhoneExtractionSteps(html, iso, digits, { requireJsonLdCorroboration: true });
  return Array.from(fullResults.values());
}

export function extractPrimaryPhone(html, countryCodeInput) {
  const phones = extractPhones(html, countryCodeInput);
  return phones.length > 0 ? phones[0] : null;
}

/**
 * Lightweight, non-validating check for whether this HTML has ANY structural
 * phone evidence at all — a tel: link, or text next to a phone label
 * ("Phone:", "Tel:", "T:", ...). Used by storeScraper to decide whether a
 * Cheerio-fetched (static) page is worth a Puppeteer re-render: if the raw
 * HTML doesn't even contain a tel: link or a labeled number, the number is
 * very likely injected client-side by JS after page load (common in
 * SPA-style Shopify sections / apps that render contact info via a
 * storefront API call), and only a real headless-browser render will ever
 * surface it.
 */
export function hasPhoneEvidence(html) {
  if (!html) return false;

  try {
    const $ = getCheerioDoc(html);
    if ($('a[href^="tel:"]').length > 0) return true;
  } catch {
    // fall through to the text-based checks below
  }

  const text = htmlToSearchableText(html);

  LABELED_PHONE_REGEX.lastIndex = 0;
  if (LABELED_PHONE_REGEX.test(text)) return true;

  SHORT_LABEL_PHONE_REGEX.lastIndex = 0;
  if (SHORT_LABEL_PHONE_REGEX.test(text)) return true;

  return false;
}

/**
 * OPT-IN, last-resort "best guess" phone: if nothing matching the
 * requested country's calling code was found anywhere, this scans for ANY
 * valid phone number (any country) in the page and returns it flagged as a
 * best guess rather than a confirmed match. This is intentionally a
 * SEPARATE function from extractPhones()/extractPrimaryPhone() (which keep
 * returning only confirmed same-country numbers, unchanged) so nothing
 * about the existing return shape/behavior changes unless a caller
 * explicitly opts in. Only wire this into storeScraper if you actually want
 * "closest available number, any country" instead of "Not found" when the
 * country doesn't match — see config.allowBestGuessPhoneCountry.
 */
// Common regions to try when scanning for ANY country's valid number as a
// last-resort "best guess". A bare, un-prefixed national number (no
// leading "+") is fundamentally ambiguous — libphonenumber can only parse
// it correctly if it's told which region to interpret it against. The old
// version of this function only ever called findPhoneNumbersInText(text)
// with NO region at all, which means it could only ever recognize numbers
// already written in full international "+..." format. Any store number
// written in plain national format (extremely common — "212-988-7816",
// "833-428-8824", "020 7946 0958", etc.) was silently invisible to the
// best-guess pass even when it was sitting right there in the footer,
// which is exactly why stores whose real, published number simply
// belonged to a different country than the one requested were still
// coming back as "Not found" instead of a flagged best guess.
//
// `undefined` is tried first (keeps the original "+..." behavior exactly
// as-is, so nothing already working changes), then a short list of the
// calling codes most commonly seen on Shopify stores. Every candidate
// still has to pass num.isValid() — full libphonenumber validation — so
// widening the region list only widens what CAN be recognized, it never
// lowers the bar for what counts as a real number.
const BEST_GUESS_FALLBACK_REGIONS = [undefined, 'US', 'GB', 'AU', 'CA', 'IE'];

// libphonenumber's isValid() only checks that a digit string is SHAPED like
// some country's phone number (right length, right leading digits) — it has
// no idea what the surrounding text actually means. Fed a bare, unlabeled
// digit run (exactly what the best-guess pass scans for), it happily calls
// plenty of non-phone content "valid": a year range ("2024/2025"), a clock-
// time range ("9.30 - 16.00"), a product rating ("4.5159235 / 5"), a plain
// year with punctuation ("1895–1946"), or an RGB colour triple
// ("255 255 255"). Every one of these matched a real store's export and got
// reported as its "best guess" phone number.
//
// These patterns catch the shapes above and reject them BEFORE a best-guess
// candidate is ever returned — checked against the exact raw text span that
// findPhoneNumbersInText() matched, not the normalized number, so this only
// ever narrows what best-guess accepts; it can't change what the strict,
// confirmed-country extractPhones()/extractPrimaryPhone() functions return.
const BEST_GUESS_REJECT_PATTERNS = [
  // Year or year range: "2024", "2024/2025", "2023-2024", "1895–1946",
  // "2026 13-15" (a date-ish fragment), "(2016-2023"
  /^\(?\d{4}\)?\s*[/\-–—]\s*\d{2,4}$/,
  /^(19|20)\d{2}$/,
  // Clock-time / opening-hours range: "9.30 - 16.00", "09:30-16:00"
  /^\d{1,2}[.:]\d{2}\s*[-–—]\s*\d{1,2}[.:]\d{2}$/,
  // Decimal rating/ratio/percentage-ish: "4.5159235 / 5", "X / 5", "X / 10",
  // a bare number with 3+ decimal places ("720.3515625", "246.328125")
  /\/\s*\d{1,3}\s*$/,
  /^\d+\.\d{3,}$/,
  // RGB-style triple: "255 255 255", "(255 255 255"
  /^\(?\d{1,3}[\s,]+\d{1,3}[\s,]+\d{1,3}\)?$/,
];

function looksLikeNonPhone(rawSpan) {
  const trimmed = (rawSpan || '').trim();
  if (!trimmed) return true;
  if (BEST_GUESS_REJECT_PATTERNS.some((re) => re.test(trimmed))) return true;

  // A short digit run that STARTS with what looks like a year (19xx/20xx)
  // is almost always a date/edition/page reference ("2026 13-15", a
  // copyright year glued to a section number, a build date) rather than a
  // phone number. Real numbers in the fallback regions above (US/GB/AU/
  // CA/IE) that happen to start with 19/20 (e.g. a UK "020..." London
  // number) always carry noticeably more digits than this catches — so
  // gating on total digit count keeps this narrow.
  if (/^(19|20)\d{2}\D/.test(trimmed)) {
    const digitCount = (trimmed.match(/\d/g) || []).length;
    if (digitCount <= 9) return true;
  }

  return false;
}

export function extractBestGuessPhone(html) {
  if (!html) return null;
  const text = htmlToSearchableText(html);

  for (const region of BEST_GUESS_FALLBACK_REGIONS) {
    try {
      const found = findPhoneNumbersInText(text, region);
      for (const item of found) {
        const num = item.number;
        if (num && num.isValid()) {
          // number is the as-written display string (same convention as
          // extractPhones()/extractPrimaryPhone()), not normalized E.164.
          const rawSpan = text.slice(item.startsAt, item.endsAt);
          if (looksLikeNonPhone(rawSpan)) continue; // date/time/rating/colour — not a real phone number
          return { number: cleanRawDisplay(rawSpan), isBestGuess: true };
        }
      }
    } catch (err) {
      logger.debug(`best-guess phone parse issue (region=${region || 'none'}):`, err.message);
    }
  }

  return null;
}

// --------------------------- CURRENCY-BASED LOCATION VERIFICATION ---------------------------
//
// Requested by product feedback: the "Country" column previously always
// just echoed back whatever country the search was RUN for (see
// scrapeOrchestrator.js/exportService.js) — it was never actually checked
// against the store itself. That's mostly harmless for Google search
// (which quotes the country/town name straight into the query), but
// Shopify Catalog search relies on Shopify's own `ships_from` tagging,
// which is frequently wrong/stale — see the Belfast "Living Room
// Furniture" catalog search that returned a pile of obviously-American
// stores (US area codes, .us domains, "(Wayne, MI)" in the store name
// itself) all still labeled "United Kingdom +44".
//
// This adds a lightweight, currency-symbol/code based signal: most
// Shopify storefronts print their currency somewhere on the page (price
// tags, a currency-symbol/code in JSON-LD product data, a
// `Shopify.currency` JS blob, an `og:price:currency`/`itemprop="priceCurrency"`
// meta tag, or a currency switcher). Comparing what currency the page
// actually shows against what the requested country's own currency is,
// is a much stronger, harder-to-fake signal than a Shopify catalog tag —
// a UK store overwhelmingly prices in £/GBP, a US one in $/USD, etc.

// Primary currency for every ISO-2 this app's calling-code list covers
// (see CALLING_CODE_TO_ISO2 in utils/callingCodeToIso2.js / isoFromCallingCode
// above). Deliberately just ONE primary currency per country — good enough
// for "does this look like the right country", not meant to be an
// exhaustive/legal currency reference.
const PRIMARY_CURRENCY_BY_ISO2 = {
  US: 'USD', GB: 'GBP', AU: 'AUD', PK: 'PKR', IN: 'INR', NZ: 'NZD', ZA: 'ZAR',
  IE: 'EUR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', AT: 'EUR',
  PT: 'EUR', FI: 'EUR', BE: 'EUR', GR: 'EUR',
  CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', TR: 'TRY',
  AE: 'AED', SA: 'SAR', SG: 'SGD', MY: 'MYR', ID: 'IDR', PH: 'PHP', TH: 'THB',
  VN: 'VND', JP: 'JPY', KR: 'KRW', CN: 'CNY', HK: 'HKD', TW: 'TWD',
  BR: 'BRL', MX: 'MXN', AR: 'ARS', CL: 'CLP', CO: 'COP', EG: 'EGP', NG: 'NGN',
  CA: 'CAD',
};

// Currency SYMBOL a given code is normally written with — used only to
// build the symbol->code lookup below (several codes share the ambiguous
// "$" symbol on purpose; that's handled separately, see AMBIGUOUS_DOLLAR_CODES).
const UNAMBIGUOUS_SYMBOL_TO_CODE = {
  '£': 'GBP',
  '€': 'EUR',
  '₹': 'INR',
  '₨': 'PKR',
  '₺': 'TRY',
  '₩': 'KRW',
  'zł': 'PLN',
  'kr': null, // SEK/NOK/DKK all use "kr" — too ambiguous to trust on its own, intentionally not mapped
};

// Every code that's written with a plain "$" somewhere in the world — a
// bare $ is NEVER treated as a positive match/mismatch signal on its own
// because of this ambiguity; it only counts once qualified by an explicit
// 3-letter code (US$, CAD$, AU$) or the page's own declared currency code.
const AMBIGUOUS_DOLLAR_CODES = new Set(['USD', 'CAD', 'AUD', 'NZD', 'SGD', 'MXN', 'HKD']);

const CURRENCY_CODE_REGEX = /\b(GBP|USD|EUR|AUD|NZD|ZAR|INR|PKR|CHF|SEK|NOK|DKK|PLN|CZK|TRY|AED|SAR|SGD|MYR|IDR|PHP|THB|VND|JPY|KRW|CNY|HKD|TWD|BRL|MXN|ARS|CLP|COP|EGP|NGN|CAD)\b/g;

// Shopify-specific structured signals: the storefront's OWN declared
// currency (much more reliable than counting symbol characters in free
// text, since a $9.99 mentioned in an unrelated blog post can't be told
// apart from a real price tag by symbol-counting alone).
const STRUCTURED_CURRENCY_PATTERNS = [
  /Shopify\.currency\s*=\s*\{[^}]*?"active"\s*:\s*"([A-Z]{3})"/,
  /"currency"\s*:\s*"([A-Z]{3})"/,
  /property=["']og:price:currency["']\s+content=["']([A-Z]{3})["']/i,
  /content=["']([A-Z]{3})["']\s+property=["']og:price:currency["']/i,
  /itemprop=["']priceCurrency["']\s+content=["']([A-Z]{3})["']/i,
  /"priceCurrency"\s*:\s*"([A-Z]{3})"/,
];

/**
 * Scans a chunk of (already-fetched, real) page HTML for currency evidence
 * and returns:
 *   - structuredCurrency: a 3-letter code the page explicitly declares
 *     (Shopify.currency, JSON-LD priceCurrency, og:price:currency meta) —
 *     the strongest possible signal, or null if none of those were found.
 *   - symbolCounts: how many times each unambiguous currency symbol (£, €,
 *     ₹, ₺, ₩) appears in the visible text — a much weaker, purely
 *     supporting signal, never used to override a structured mismatch in
 *     the other direction.
 *   - codeCounts: how many times each 3-letter currency code (GBP, USD,
 *     EUR, ...) appears anywhere in the page as a standalone word.
 * Never guesses/fabricates anything — every value here comes straight out
 * of HTML that was actually fetched from the store (or its own linked
 * pages), same as every other extractor in this file.
 */
export function detectCurrencySignal(html) {
  const result = { structuredCurrency: null, symbolCounts: {}, codeCounts: {} };
  if (!html) return result;

  for (const pattern of STRUCTURED_CURRENCY_PATTERNS) {
    const match = html.match(pattern);
    if (match && match[1]) {
      result.structuredCurrency = match[1].toUpperCase();
      break;
    }
  }

  const text = htmlToSearchableText(html);

  for (const [symbol, code] of Object.entries(UNAMBIGUOUS_SYMBOL_TO_CODE)) {
    if (!code) continue;
    const count = text.split(symbol).length - 1;
    if (count > 0) result.symbolCounts[code] = (result.symbolCounts[code] || 0) + count;
  }

  let codeMatch;
  CURRENCY_CODE_REGEX.lastIndex = 0;
  while ((codeMatch = CURRENCY_CODE_REGEX.exec(text)) !== null) {
    const code = codeMatch[1].toUpperCase();
    result.codeCounts[code] = (result.codeCounts[code] || 0) + 1;
  }

  return result;
}

/**
 * Compares the currency signal actually found on a store's page(s) against
 * the currency expected for the country the search was run for, and
 * returns one of:
 *   'match'     — strong evidence the store DOES price in the expected
 *                 country's currency (structured declaration, or a real
 *                 symbol/code count clearly pointing the right way).
 *   'mismatch'  — strong evidence it does NOT (a different currency is
 *                 explicitly declared, or a different country's
 *                 unambiguous symbol/code appears repeatedly with zero
 *                 sign of the expected one anywhere).
 *   'uncertain' — not enough signal either way (no prices found, requested
 *                 country's currency isn't in PRIMARY_CURRENCY_BY_ISO2, or
 *                 everything found is the ambiguous "$" symbol with no
 *                 qualifying code/structured data) — callers should treat
 *                 this the same as "no opinion", never as a rejection.
 * `iso2` is whatever isoFromCallingCode(countryCode) resolved to.
 */
export function checkCurrencyMatchesCountry(currencySignal, iso2) {
  const expected = PRIMARY_CURRENCY_BY_ISO2[iso2];
  if (!expected) return { verdict: 'uncertain', expectedCurrency: null, detectedCurrency: null };

  if (currencySignal.structuredCurrency) {
    const declared = currencySignal.structuredCurrency;
    if (declared === expected) return { verdict: 'match', expectedCurrency: expected, detectedCurrency: declared };
    // The ambiguous "$" family (USD/CAD/AUD/...) sharing a symbol doesn't
    // make them interchangeable currencies — a declared USD on a page when
    // GBP was expected is still a real mismatch.
    return { verdict: 'mismatch', expectedCurrency: expected, detectedCurrency: declared };
  }

  const symbolHitsForExpected = currencySignal.symbolCounts[expected] || 0;
  const codeHitsForExpected = currencySignal.codeCounts[expected] || 0;
  if (symbolHitsForExpected > 0 || codeHitsForExpected > 0) {
    return { verdict: 'match', expectedCurrency: expected, detectedCurrency: expected };
  }

  // Nothing matched the expected currency — look for a confident OTHER
  // currency instead. Only unambiguous symbols/explicit 3-letter codes
  // count (never a bare "$", which is shared by a dozen countries and
  // proves nothing on its own).
  let bestOther = null;
  let bestOtherCount = 0;
  for (const [code, count] of Object.entries(currencySignal.codeCounts)) {
    if (code === expected) continue;
    if (count > bestOtherCount) { bestOther = code; bestOtherCount = count; }
  }
  for (const [code, count] of Object.entries(currencySignal.symbolCounts)) {
    if (code === expected) continue;
    if (count > bestOtherCount) { bestOther = code; bestOtherCount = count; }
  }

  // Require a couple of repeated hits, not just one stray mention, before
  // calling it a mismatch — e.g. a single "$10 gift with purchase" line
  // quoted once in a blog post shouldn't sink an otherwise-genuine store.
  if (bestOther && bestOtherCount >= 2) {
    return { verdict: 'mismatch', expectedCurrency: expected, detectedCurrency: bestOther };
  }

  return { verdict: 'uncertain', expectedCurrency: expected, detectedCurrency: null };
}

//
// Some stores publish their phone number only baked into an image (a logo,
// a banner graphic, a scanned business card) with no text/tel: equivalent
// anywhere on the page. There is no way to recover that without OCR — a
// text-only scrape fundamentally cannot see it. This COULD be added with
// Tesseract.js (download each candidate image, run OCR, regex/validate the
// result same as any other candidate), but it was deliberately left out
// here because it adds a real image download + OCR pass per store, which
// meaningfully slows down every single scrape for a case that's genuinely
// rare in practice (the overwhelming majority of stores publish their
// number as real text). Revisit only if this turns out to be a common miss
// in practice.