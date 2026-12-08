import crypto from 'crypto';
import config from '../config.js';

// Name of the cookie used to identify a logged-out visitor across requests
// (and across page refreshes / browser reopens). Deliberately NOT the same
// name as anything auth-related — this cookie has nothing to do with login,
// it only exists so guestLimitService.js can count how many unique
// verified Shopify stores this particular browser has already received.
export const GUEST_COOKIE_NAME = 'guest_id';

// 1 year — long enough that a returning visitor keeps their (already-used)
// allowance instead of silently getting a fresh 10 every time the cookie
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

// Reads the existing `guest_id` cookie if present; otherwise mints a new
// opaque id and sets it as an HttpOnly cookie on the response. Runs AFTER
// attachUser (see routes/scrape.js), so by the time this middleware runs we
// already know whether the request is authenticated. We still resolve/set
// a guestId even for logged-in requests (cheap, harmless) so that if the
// same browser later logs out, it doesn't suddenly get a fresh guest
// allowance — but the guest limit itself is only ever CHECKED for
// unauthenticated requests (see guestLimitService.js / scrapeController.js).
//
// req.guestId is always a string after this middleware runs.
export function attachGuestIdentity(req, res, next) {
  const existing = req.cookies ? req.cookies[GUEST_COOKIE_NAME] : undefined;

  if (existing && typeof existing === 'string' && existing.length >= 16) {
    req.guestId = existing;
    return next();
  }

  const guestId = generateGuestId();
  req.guestId = guestId;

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

export default { attachGuestIdentity, GUEST_COOKIE_NAME };