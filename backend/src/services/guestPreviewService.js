import config from '../config.js';

// Free preview for logged-out visitors on the industry pages: they can run ONE
// Custom Query search at a time (country + niche only — no Town, no ZIP codes)
// and are shown up to GUEST_PREVIEW_LEADS sample leads. Only leads that have
// BOTH a real phone number and a real email count, so the sample is useful.
// The server enforces all of this itself (see scrapeController.startScrape) —
// the frontend only hides/locks the matching controls.
export const GUEST_PREVIEW_LEADS = 3;
// Search result pages fetched for a preview job. Keeps the search-API cost of
// an anonymous request small (a logged-in job auto-paginates much further).
export const GUEST_PREVIEW_MAX_PAGES = 2;

const WINDOW_MS = 60 * 60 * 1000;
const hits = new Map(); // key -> [timestamps]

function prune(key, now) {
  const list = (hits.get(key) || []).filter((t) => now - t < WINDOW_MS);
  if (list.length) hits.set(key, list);
  else hits.delete(key);
  return list;
}

// Sliding-window limiter, in memory (per process). Cheap protection so one
// browser / IP can't farm unlimited free samples. Call ONLY when a preview job
// is really about to start; a successful call records the hit.
export function checkAndRecordPreviewSearch(guestId, ip) {
  const now = Date.now();
  const guestKey = `g:${guestId}`;
  const ipKey = `i:${ip || 'unknown'}`;
  const guestHits = prune(guestKey, now);
  const ipHits = prune(ipKey, now);

  const overGuest = guestHits.length >= config.guestPreviewSearchesPerHour;
  const overIp = ipHits.length >= config.guestPreviewSearchesPerHourPerIp;
  if (overGuest || overIp) {
    const oldest = Math.min(overGuest ? guestHits[0] : Infinity, overIp ? ipHits[0] : Infinity);
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000)) };
  }

  hits.set(guestKey, [...guestHits, now]);
  hits.set(ipKey, [...ipHits, now]);
  return { ok: true };
}

// A phone/email value counts only if the scraper really found it. 'Not found'
// is the scraper's placeholder; a phone flagged as a best guess is not trusted.
export function isRealContact(value) {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  return v.length > 0 && v.toLowerCase() !== 'not found';
}

export function isPreviewQualifyingLead(store) {
  return (
    isRealContact(store?.phoneNumber) &&
    !store?.phoneNumberIsBestGuess &&
    isRealContact(store?.email)
  );
}

export default {
  GUEST_PREVIEW_LEADS,
  GUEST_PREVIEW_MAX_PAGES,
  checkAndRecordPreviewSearch,
  isRealContact,
  isPreviewQualifyingLead,
};