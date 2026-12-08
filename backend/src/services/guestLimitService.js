import prisma from '../prismaClient.js';

// Lifetime free allowance for a logged-out visitor: 3 Shopify leads.
// Once a guest has used all 3, getEffectiveLimit() below throws
// LoginRequiredError and the frontend (LeadsPage.jsx) opens the "Contact
// sales team" form instead of letting them generate more leads.
// Change this single constant to change the free allowance.
export const GUEST_FREE_LEAD_LIMIT = 3;

// Thrown by getEffectiveLimit() when a guest has no allowance left. The
// controller (scrapeController.startScrape, next task) is expected to catch
// this and translate it into the stable `LOGIN_REQUIRED` HTTP response
// documented in the PDF (section 21).
export class LoginRequiredError extends Error {
  constructor(usage) {
    super("You've used your free leads. Please contact our sales team for more.");
    this.name = 'LoginRequiredError';
    this.code = 'LOGIN_REQUIRED';
    this.limit = GUEST_FREE_LEAD_LIMIT;
    this.used = usage.leadsUsed;
    this.remaining = 0;
  }
}

// Fetches (or lazily creates) the guest_usage row for this guestId. Every
// other function below goes through this so there's exactly one place that
// creates the row.
async function getOrCreateUsage(guestId) {
  return prisma.guestUsage.upsert({
    where: { guestId },
    update: {},
    create: { guestId, leadsUsed: 0 },
  });
}

// Read-only snapshot of a guest's usage — used by GET /api/guest/usage and
// by the progress endpoint (next task). Never mutates anything.
export async function getGuestUsage(guestId) {
  const usage = await getOrCreateUsage(guestId);
  const remaining = Math.max(GUEST_FREE_LEAD_LIMIT - usage.leadsUsed, 0);
  return {
    limit: GUEST_FREE_LEAD_LIMIT,
    used: usage.leadsUsed,
    remaining,
    requiresLogin: remaining <= 0,
  };
}

// Core rule from the PDF (section 7):
//   if authenticatedUser: return requestedLimit
//   else: remaining = 10 - leadsUsed; throw LOGIN_REQUIRED if remaining <= 0;
//         return min(requestedLimit, remaining)
//
// `user` should be req.user as attached by middleware/auth.js (undefined for
// guests). `requestedLimit` is whatever the client asked for (already
// clamped/defaulted by the caller) — a guest can never raise their own
// ceiling by sending a bigger number, per PDF section 23 ("Never accept
// effectiveLimit from an unauthenticated client without clamping it").
export async function getEffectiveLimit(user, guestId, requestedLimit) {
  if (user) {
    return requestedLimit;
  }

  const usage = await getOrCreateUsage(guestId);
  const remaining = GUEST_FREE_LEAD_LIMIT - usage.leadsUsed;

  if (remaining <= 0) {
    throw new LoginRequiredError(usage);
  }

  const safeRequested =
    Number.isFinite(requestedLimit) && requestedLimit > 0 ? requestedLimit : remaining;

  return Math.min(safeRequested, remaining);
}

// Atomically records that ONE more unique verified Shopify store was just
// accepted for this guest. Must be called exactly once per unique lead,
// from the same place that increments job.successfulCount for a guest job
// (scrapeOrchestrator.js / jobManager.js — next task), never from the
// frontend.
//
// Race-safety (PDF section 10): this uses a single conditional UPDATE
// ("only increment if leadsUsed < limit") instead of a
// read-then-write pair, so concurrent store-scraping workers (p-limit)
// can never both read leadsUsed=9 and both push it to 11. Postgres
// evaluates the WHERE clause and the SET atomically per row, so only as
// many concurrent callers as there is remaining room will ever see
// accepted: true.
//
// Returns { accepted, leadsUsed, remaining, limitReached }.
//   accepted=false means the slot was already full (caller must treat this
//   exactly like a duplicate/rejected candidate — do NOT persist the lead).
export async function incrementGuestUsage(guestId) {
  const result = await prisma.$queryRaw`
    UPDATE "guest_usage"
    SET "leadsUsed" = "leadsUsed" + 1, "updatedAt" = NOW()
    WHERE "guestId" = ${guestId} AND "leadsUsed" < ${GUEST_FREE_LEAD_LIMIT}
    RETURNING "leadsUsed"
  `;

  if (result.length === 0) {
    // Either the guest was already at the limit, or (first-ever call for
    // this guestId) the row doesn't exist yet — attachGuestIdentity +
    // getEffectiveLimit should always have created it first via
    // getOrCreateUsage, but guard here anyway rather than throwing.
    const usage = await getOrCreateUsage(guestId);
    const remaining = Math.max(GUEST_FREE_LEAD_LIMIT - usage.leadsUsed, 0);
    return {
      accepted: false,
      leadsUsed: usage.leadsUsed,
      remaining,
      limitReached: remaining <= 0,
    };
  }

  const leadsUsed = result[0].leadsUsed;
  const remaining = Math.max(GUEST_FREE_LEAD_LIMIT - leadsUsed, 0);
  return {
    accepted: true,
    leadsUsed,
    remaining,
    limitReached: remaining <= 0,
  };
}

export default {
  GUEST_FREE_LEAD_LIMIT,
  LoginRequiredError,
  getGuestUsage,
  getEffectiveLimit,
  incrementGuestUsage,
};