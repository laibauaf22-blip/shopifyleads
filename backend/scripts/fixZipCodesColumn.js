// One-time fix: jobs."zipCodes" must be TEXT[] (Prisma String[]).
// On Heroku it was created as JSON/JSONB, which makes prisma.job.findFirst()
// fail with P2023. Safe to run more than once (does nothing if already TEXT[]).
//
// Run on Heroku:  heroku run "cd backend && node scripts/fixZipCodesColumn.js" -a blogmads-ai
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

try {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT data_type, udt_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'jobs' AND column_name = 'zipCodes'`
  );

  if (!rows.length) {
    console.log('zipCodes column missing -> creating it as TEXT[]');
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "jobs" ADD COLUMN "zipCodes" TEXT[] DEFAULT ARRAY[]::TEXT[]`
    );
  } else if (rows[0].data_type === 'ARRAY') {
    console.log(`zipCodes is already an array (${rows[0].udt_name}). Nothing to do.`);
  } else {
    console.log(`zipCodes is ${rows[0].data_type}/${rows[0].udt_name} -> converting to TEXT[]`);
    await prisma.$transaction([
      prisma.$executeRawUnsafe(
        `ALTER TABLE "jobs" ADD COLUMN "zipCodes_fix" TEXT[] DEFAULT ARRAY[]::TEXT[]`
      ),
      prisma.$executeRawUnsafe(
        `UPDATE "jobs"
         SET "zipCodes_fix" = ARRAY(SELECT jsonb_array_elements_text("zipCodes"::jsonb))
         WHERE "zipCodes" IS NOT NULL AND jsonb_typeof("zipCodes"::jsonb) = 'array'`
      ),
      prisma.$executeRawUnsafe(`ALTER TABLE "jobs" DROP COLUMN "zipCodes"`),
      prisma.$executeRawUnsafe(`ALTER TABLE "jobs" RENAME COLUMN "zipCodes_fix" TO "zipCodes"`),
    ]);
    console.log('Done: zipCodes converted to TEXT[].');
  }
} catch (err) {
  console.error('Fix failed:', err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}