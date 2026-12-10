import prisma from '../prismaClient.js';

// Lifetime free allowance for a logged-out visitor: 3 leads, ONE TIME.
// Once a guest has used all 3, getEffectiveLimit() below throws
// LoginRequiredError (and the free preview returns PREVIEW_RATE_LIMITED) and
// the frontend opens the "Contact sales team" form instead of letting them
// generate more leads. Change this single constant to change the allowance.
export const GUEST_FREE_LEAD_LIMIT = 3;

// How the allowance is remembered
// -------------------------------
// The visitor is tracked by up to three identities ("keys"), all stored as
// rows of the existing guest_usage table (no migration needed):
//   <guest cookie id>     the browser's guest_id cookie
//   dev:<device id>       random id the frontend keeps in localStorage
//   ip:<ip address>       the visitor's IP (IPv6 reduced to its /64 network)
// A visitor has used N free leads if ANY of their keys says N (we take the
// highest). Every accepted lead raises ALL their keys together, so refreshing,
// clearing cookies, or opening a private window on the same network cannot
// start a fresh allowance. See middleware/guestIdentity.js for how keys are built.

// Thrown by getEffectiveLimit() when a guest has no allowance left. The
// controller (scrapeController.startScrape) catches this and translates it
// into the stable `LOGIN_REQUIRED` HTTP response.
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

// De-duplicated list of every key to check/update for this visitor.
function allKeys(guestId, keys) {
  const set = new Set([guestId, ...(Array.isArray(keys) ? keys : [])].filter(Boolean));
  return [...set];
}

// Highest leadsUsed across all of the visitor's keys (0 if none have a row yet).
async function readUsed(keys) {
  const rows = await prisma.guestUsage.findMany({
    where: { guestId: { in: keys } },
    select: { guestId: true, leadsUsed: true },
  });
  const used = rows.reduce((max, r) => Math.max(max, r.leadsUsed), 0);
  return { used, rows };
}

// Once someone is out of free leads, make sure EVERY identity they currently
// have is marked as used too — so if their IP later changes (mobile data, VPN)
// or they clear cookies, the remaining identity still blocks them.
// Best-effort: never allowed to break a request.
async function markAllUsed(keys, used) {
  try {
    await Promise.all(
      keys.map((k) =>
        prisma.guestUsage.upsert({
          where: { guestId: k },
          update: { leadsUsed: used },
          create: { guestId: k, leadsUsed: used },
        })
      )
    );
  } catch {
    // non-critical
  }
}

// Read-only snapshot of a guest's usage — used by GET /api/guest/usage, by
// the progress endpoint, and by the free-preview gate. Only writes (via
// markAllUsed) to spread an already-exhausted allowance to new identities.
export async function getGuestUsage(guestId, keys) {
  const ids = allKeys(guestId, keys);
  const { used, rows } = await readUsed(ids);
  const remaining = Math.max(GUEST_FREE_LEAD_LIMIT - used, 0);

  if (remaining <= 0 && rows.length < ids.length) {
    // New cookie / device / IP for someone who already used their leads.
    await markAllUsed(ids, used);
  }

  return {
    limit: GUEST_FREE_LEAD_LIMIT,
    used,
    remaining,
    requiresLogin: remaining <= 0,
  };
}

// Core rule:
//   if authenticatedUser: return requestedLimit
//   else: remaining = LIMIT - (highest usage across the visitor's keys);
//         throw LOGIN_REQUIRED if remaining <= 0;
//         return min(requestedLimit, remaining)
//
// `user` should be req.user as attached by middleware/auth.js (undefined for
// guests). `requestedLimit` is whatever the client asked for (already
// clamped/defaulted by the caller) — a guest can never raise their own
// ceiling by sending a bigger number.
export async function getEffectiveLimit(user, guestId, requestedLimit, keys) {
  if (user) {
    return requestedLimit;
  }

  const usage = await getGuestUsage(guestId, keys);

  if (usage.remaining <= 0) {
    throw new LoginRequiredError({ leadsUsed: usage.used });
  }

  const safeRequested =
    Number.isFinite(requestedLimit) && requestedLimit > 0 ? requestedLimit : usage.remaining;

  return Math.min(safeRequested, usage.remaining);
}

// Records that ONE more unique lead was just accepted for this visitor. Must
// be called exactly once per unique lead, from the scraping loop
// (scrapeOrchestrator.js), never from the frontend.
//
// Race-safety: the check-then-increment runs inside a transaction that first
// takes a Postgres advisory lock per key (in sorted order, so two requests
// can't deadlock). Concurrent store-scraping workers (p-limit) therefore
// queue up here, and only as many as there is real room left will ever get
// accepted: true — a visitor can never end up with a 4th counted lead.
//
// Every key of the visitor is set to the SAME new total, so identities stay
// in sync: the new total is always (highest existing usage + 1).
//
// Returns { accepted, leadsUsed, remaining, limitReached }.
//   accepted=false means the allowance was already full (caller must treat
//   this exactly like a rejected candidate — do NOT persist/show the lead).
export async function incrementGuestUsage(guestId, keys) {
  const ids = allKeys(guestId, keys).sort();

  return prisma.$transaction(async (tx) => {
    for (const k of ids) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${k}::text))`;
    }

    const rows = await tx.guestUsage.findMany({
      where: { guestId: { in: ids } },
      select: { leadsUsed: true },
    });
    const used = rows.reduce((max, r) => Math.max(max, r.leadsUsed), 0);

    if (used >= GUEST_FREE_LEAD_LIMIT) {
      // Already full — make sure every identity knows it.
      for (const k of ids) {
        await tx.guestUsage.upsert({
          where: { guestId: k },
          update: { leadsUsed: used },
          create: { guestId: k, leadsUsed: used },
        });
      }
      return { accepted: false, leadsUsed: used, remaining: 0, limitReached: true };
    }

    const next = used + 1;
    for (const k of ids) {
      await tx.guestUsage.upsert({
        where: { guestId: k },
        update: { leadsUsed: next },
        create: { guestId: k, leadsUsed: next },
      });
    }

    const remaining = Math.max(GUEST_FREE_LEAD_LIMIT - next, 0);
    return { accepted: true, leadsUsed: next, remaining, limitReached: remaining <= 0 };
  });
}

export default {
  GUEST_FREE_LEAD_LIMIT,
  LoginRequiredError,
  getGuestUsage,
  getEffectiveLimit,
  incrementGuestUsage,
};