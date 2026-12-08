import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';
import config from '../config.js';

// Live, database-backed allowlist (replaces the old hardcoded
// config.allowedEmails check). Admin emails (config.adminEmails) are ALWAYS
// allowed and can never be removed, so the admins can never lock themselves
// out, even if this table is empty or the DB lookup fails.

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CACHE_TTL_MS = 15 * 1000;

let cache = { set: null, at: 0 };
let readyPromise = null;

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return EMAIL_REGEX.test(normalizeEmail(email));
}

export function isAdmin(email) {
  return config.adminEmails.includes(normalizeEmail(email));
}

function invalidateCache() {
  cache = { set: null, at: 0 };
}

// Creates the table on first use if the Prisma migration hasn't been run yet
// (so the feature works even before `prisma migrate deploy`). If the table
// is brand new it is seeded from config.allowedEmails (the old hardcoded /
// ALLOWED_EMAILS list), so nobody who could log in before gets locked out.
// All statements are idempotent and match the migration SQL exactly.
function ensureTable() {
  if (!readyPromise) {
    readyPromise = (async () => {
      const exists = await prisma.$queryRawUnsafe(`SELECT to_regclass('public.allowed_emails')::text AS t`);
      const alreadyThere = !!(exists && exists[0] && exists[0].t);
      if (alreadyThere) return;

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "allowed_emails" (
          "id" SERIAL NOT NULL,
          "email" TEXT NOT NULL,
          "addedBy" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "allowed_emails_pkey" PRIMARY KEY ("id")
        )`);
      await prisma.$executeRawUnsafe(
        `CREATE UNIQUE INDEX IF NOT EXISTS "allowed_emails_email_key" ON "allowed_emails"("email")`
      );
      for (const email of config.allowedEmails) {
        await prisma.$executeRawUnsafe(
          `INSERT INTO "allowed_emails" ("email", "addedBy") VALUES ($1, 'system-seed') ON CONFLICT ("email") DO NOTHING`,
          email
        );
      }
      logger.info('allowed_emails table created and seeded from config.');
    })().catch((err) => {
      readyPromise = null; // retry next time
      throw err;
    });
  }
  return readyPromise;
}

async function loadSet() {
  const now = Date.now();
  if (cache.set && now - cache.at < CACHE_TTL_MS) return cache.set;
  await ensureTable();
  const rows = await prisma.$queryRawUnsafe(`SELECT "email" FROM "allowed_emails"`);
  const set = new Set(rows.map((r) => r.email));
  cache = { set, at: now };
  return set;
}

// True if this email may sign up / log in / keep using an existing session.
export async function isAllowed(email) {
  const clean = normalizeEmail(email);
  if (!clean) return false;
  if (isAdmin(clean)) return true;
  try {
    const set = await loadSet();
    return set.has(clean);
  } catch (err) {
    // DB hiccup: fall back to the old static list rather than locking
    // everyone out.
    logger.error('allowed-email lookup failed, falling back to config list:', err);
    return config.allowedEmails.includes(clean);
  }
}

// Returns every allowed email (plus admin emails flagged as locked) with
// whether an account has already been created for it.
export async function listAllowed() {
  await ensureTable();
  const rows = await prisma.$queryRawUnsafe(
    `SELECT "email", "addedBy", "createdAt" FROM "allowed_emails" ORDER BY "createdAt" DESC`
  );
  const emails = Array.from(new Set([...rows.map((r) => r.email), ...config.adminEmails]));
  const users = await prisma.user.findMany({
    where: { email: { in: emails } },
    select: { email: true, name: true, createdAt: true },
  });
  const userMap = new Map(users.map((u) => [u.email, u]));
  const rowMap = new Map(rows.map((r) => [r.email, r]));

  const out = emails.map((email) => {
    const row = rowMap.get(email);
    const user = userMap.get(email);
    return {
      email,
      isAdmin: isAdmin(email),
      addedBy: row?.addedBy || null,
      addedAt: row?.createdAt || null,
      hasAccount: !!user,
      name: user?.name || null,
    };
  });
  // Admins first, then newest additions.
  out.sort((a, b) => Number(b.isAdmin) - Number(a.isAdmin) || new Date(b.addedAt || 0) - new Date(a.addedAt || 0));
  return out;
}

export async function addAllowed(email, addedBy) {
  const clean = normalizeEmail(email);
  await ensureTable();
  if (isAdmin(clean)) return { created: false, email: clean };
  const inserted = await prisma.$queryRawUnsafe(
    `INSERT INTO "allowed_emails" ("email", "addedBy") VALUES ($1, $2) ON CONFLICT ("email") DO NOTHING RETURNING "id"`,
    clean,
    addedBy || null
  );
  invalidateCache();
  return { created: inserted.length > 0, email: clean };
}

export async function removeAllowed(email) {
  const clean = normalizeEmail(email);
  await ensureTable();
  const deleted = await prisma.$queryRawUnsafe(
    `DELETE FROM "allowed_emails" WHERE "email" = $1 RETURNING "id"`,
    clean
  );
  invalidateCache();
  return { removed: deleted.length > 0, email: clean };
}

export default { isAllowed, listAllowed, addAllowed, removeAllowed, normalizeEmail, isValidEmail, isAdmin };