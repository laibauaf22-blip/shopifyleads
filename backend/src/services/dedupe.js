export function normalizeDomain(url) {
  try {
    const { hostname } = new URL(url);
    return hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

function normalizeEmail(email) {
  return (email || '').trim().toLowerCase();
}

function normalizePhone(phone) {
  return (phone || '').replace(/[^\d+]/g, '');
}

const EMPTY_VALUES = new Set(['', 'not found', 'n/a', 'na', 'null', 'undefined']);

function isEmpty(value) {
  return EMPTY_VALUES.has(String(value || '').trim().toLowerCase());
}

/**
 * Removes duplicate stores based on normalized domain name.
 * Keeps the first occurrence (which retains the most complete data if scraped in order).
 */
export function dedupeStores(stores) {
  const seen = new Map(); // domain -> kept store (so we can merge discoveryZips into it)
  const unique = [];

  for (const store of stores) {
    const domain = normalizeDomain(store.websiteUrl);
    const existing = seen.get(domain);

    if (existing) {
      // Same store found via more than one ZIP (ZIP-batch mode only) —
      // keep the first-seen store's data, but retain every ZIP that
      // discovered it instead of silently dropping the others.
      if (store.discoveryZips?.length) {
        const merged = new Set([...(existing.discoveryZips || []), ...store.discoveryZips]);
        existing.discoveryZips = Array.from(merged);
        if (!existing.discoveryZip) existing.discoveryZip = existing.discoveryZips[0] || null;
      }
      continue;
    }

    seen.set(domain, store);
    unique.push(store);
  }

  return {
    unique,
    duplicatesRemoved: stores.length - unique.length,
  };
}

/**
 * A real business phone/email belongs to exactly one store... MOST of the time.
 *
 * BUG FIX (see backend/README or the dev chat that flagged this): the old
 * version blanked out (set to "Not found") ANY phone/email that repeated
 * across 2+ different domains, on the assumption that a repeat always means
 * a shared theme default / chat-widget placeholder / scraping artifact.
 *
 * That assumption breaks for a very common, completely legitimate case:
 * multi-brand groups. A single company frequently runs several *different*
 * Shopify stores (different niches/domains) off ONE shared business phone
 * number and/or one shared inbox — e.g. a car-parts group running
 * "coilovers.co.uk", "milltekexhaustshop.com", and "hardraceshop.com" side
 * by side, all publishing the exact same real support number. The old
 * threshold of ">1" wiped that number from every single one of those
 * stores, even though it's genuine, store-published info.
 *
 * FIX: raise the bar from "appears more than once" to "appears on more
 * than SHARED_CONTACT_MIN_DOMAINS different domains" (configurable, default
 * 4 — see config.js / SHARED_CONTACT_MIN_DOMAINS env var). A small sibling-
 * brand cluster (2-4 stores sharing one real number) now survives; a number
 * that shows up on a large, unrelated swath of the batch (the actual
 * signature of a shared widget/theme default) still gets cleared.
 */
export function filterAuthenticContacts(stores, minDomains = 4) {
  const phoneDomains = new Map(); // normalized phone -> Set of domains
  const emailDomains = new Map(); // normalized email -> Set of domains

  for (const store of stores) {
    const domain = normalizeDomain(store.websiteUrl);
    const phone = normalizePhone(store.phoneNumber);
    const email = normalizeEmail(store.email);

    if (!isEmpty(phone)) {
      if (!phoneDomains.has(phone)) phoneDomains.set(phone, new Set());
      phoneDomains.get(phone).add(domain);
    }
    if (!isEmpty(email)) {
      if (!emailDomains.has(email)) emailDomains.set(email, new Set());
      emailDomains.get(email).add(domain);
    }
  }

  let phonesFlagged = 0;
  let emailsFlagged = 0;

  const cleaned = stores.map((store) => {
    const phone = normalizePhone(store.phoneNumber);
    const email = normalizeEmail(store.email);

    const next = { ...store };

    if (!isEmpty(phone) && phoneDomains.get(phone).size > minDomains) {
      next.phoneNumber = 'Not found';
      phonesFlagged += 1;
    }
    if (!isEmpty(email) && emailDomains.get(email).size > minDomains) {
      next.email = 'Not found';
      emailsFlagged += 1;
    }

    return next;
  });

  return { stores: cleaned, phonesFlagged, emailsFlagged };
}

export default { dedupeStores, filterAuthenticContacts, normalizeDomain };