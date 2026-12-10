import crypto from 'crypto';
import config from '../config.js';

// Name of the cookie used to identify a logged-out visitor across requests
// (and across page refreshes / browser reopens). Deliberately NOT the same
// name as anything auth-related — this cookie has nothing to do with login,
// it only exists so guestLimitService.js can count how many unique
// verified Shopify stores this particular browser has already received.
export const GUEST_COOKIE_NAME = 'guest_id';

// Header the frontend (api.js) sends with a random id kept in localStorage.
// A second, independent "device" identity: it survives clearing cookies only
// if the visitor forgets to clear site data too, and costs nothing to check.
export const DEVICE_HEADER_NAME = 'x-device-id';

// 1 year — long enough that a returning visitor keeps their (already-used)
// allowance instead of silently getting a fresh one every time the cookie
// happens to expire. There is no reset logic anywhere else, so the cookie
// lifetime is the only thing that would ever "forgive" a guest, and it
// should not.
const GUEST_COOKIE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

function generateGuestId() {
  // 24 random bytes -> 32-char base64url token. Opaque on purpose: it must
  // not be guessable/incrementable, and it must not leak any internal
  // database id (see PDF security section 23).
  return crypto.randomBytes(24).toString('base64url');
}

// Turns req.ip into a stable per-visitor key.
//  - IPv4-mapped IPv6 (::ffff:1.2.3.4) -> plain IPv4.
//  - Other IPv6 -> only the first 4 groups (the /64 network). Phones and
//    laptops rotate the last 64 bits ("privacy addresses") all the time, so
//    keying on the full address would hand out a fresh claim each rotation.
//  - Loopback / empty -> null (local development: don't lock yourself out).
export function normalizeIp(rawIp) {
  if (!rawIp || typeof rawIp !== 'string') return null;
  let ip = rawIp.trim().toLowerCase();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (!ip || ip === '::1' || ip === '127.0.0.1' || ip === 'localhost') return null;
  if (ip.includes(':')) {
    // Expand "::" so we always look at the real first 4 groups.
    const [head, tail] = ip.split('::');
    const headGroups = head ? head.split(':') : [];
    const tailGroups = tail !== undefined && tail ? tail.split(':') : [];
    const missing = Math.max(8 - headGroups.length - tailGroups.length, 0);
    const full = tail === undefined ? headGroups : [...headGroups, ...Array(missing).fill('0'), ...tailGroups];
    return full.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
  }
  return ip;
}

// Every identity the free allowance is tracked against: the guest cookie,
// the device id header, and the visitor's IP. guestLimitService.js treats the
// visitor as having used their free leads if ANY of these has.
function buildGuestKeys(req, guestId) {
  const keys = [guestId];

  const rawDevice = req.get ? req.get(DEVICE_HEADER_NAME) : undefined;
  if (typeof rawDevice === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(rawDevice)) {
    keys.push(`dev:${rawDevice}`);
  }

  if (config.guestIpLimitEnabled) {
    const ip = normalizeIp(req.ip);
    if (ip) keys.push(`ip:${ip}`);
  }

  return keys;
}

// Reads the existing `guest_id` cookie if present; otherwise mints a new
// opaque id and sets it as an HttpOnly cookie on the response. Runs AFTER
// attachUser (see routes/scrape.js), so by the time this middleware runs we
// already know whether the request is authenticated. We still resolve/set
// a guestId even for logged-in requests (cheap, harmless) so that if the
// same browser later logs out, it doesn't suddenly get a fresh guest
// allowance — but the guest limit itself is only ever CHECKED for
// unauthenticated requests (see guestLimitService.js / scrapeController.js).
//
// After this runs:
//   req.guestId   -> string, the cookie identity (always set)
//   req.guestKeys -> string[], cookie + device + IP identities (see above)
export function attachGuestIdentity(req, res, next) {
  const existing = req.cookies ? req.cookies[GUEST_COOKIE_NAME] : undefined;

  if (existing && typeof existing === 'string' && existing.length >= 16) {
    req.guestId = existing;
    req.guestKeys = buildGuestKeys(req, existing);
    return next();
  }

  const guestId = generateGuestId();
  req.guestId = guestId;
  req.guestKeys = buildGuestKeys(req, guestId);

  res.cookie(GUEST_COOKIE_NAME, guestId, {
    httpOnly: true,
    // Secure cookies require HTTPS; only enforce that in production so
    // local http://localhost dev keeps working exactly as before.
    secure: config.nodeEnv === 'production',
    // 'lax' lets the cookie survive normal top-level navigation/redirects
    // (e.g. after login) while still blocking cross-site requests.
    sameSite: 'lax',
    maxAge: GUEST_COOKIE_MAX_AGE_MS,
    path: '/',
  });

  next();
}

export default { attachGuestIdentity, GUEST_COOKIE_NAME, DEVICE_HEADER_NAME, normalizeIp };