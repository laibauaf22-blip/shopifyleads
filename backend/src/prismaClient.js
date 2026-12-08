// Shared Prisma Client instance. Import this everywhere instead of creating
// `new PrismaClient()` in multiple files — that would open a separate
// connection pool per file, which adds up fast in a scraper that already
// juggles many concurrent operations.

import pkg from '@prisma/client';

const { PrismaClient } = pkg;

const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__prisma__ ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

// In dev, `nodemon` restarts the process on every file save, which would
// otherwise create a fresh PrismaClient (and a fresh connection pool) each
// time. Stashing it on `globalThis` keeps a single instance alive across
// those restarts within the same process.
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__prisma__ = prisma;
}

export default prisma;