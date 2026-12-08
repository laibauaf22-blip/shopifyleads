// ONE-TIME BACKFILL SCRIPT
//
// The homepage "Live dashboard" counters read from a single shared
// `global_stats` DB row (see backend/src/services/statsService.js), which
// only started being written to once that feature was added. Every search
// run BEFORE that point already exists on disk as job files in
// backend/data/jobs/ (*.meta.json + *.ndjson) — that data isn't lost, it
// just never got counted into global_stats.
//
// This script scans every *.meta.json / *.ndjson pair in backend/data/jobs,
// computes the same totals statsService would have accumulated live
// (totalSearches/googleSearches/catalogSearches from job count + source,
// totalLeads/googleLeads/catalogLeads from ndjson line count minus each
// job's recorded `duplicatesRemoved`), and writes that as the new baseline
// into the global_stats row (id=1).
//
// Run once from the backend/ folder:
//   node scripts/backfillGlobalStats.js
//
// Safe to re-run: it always recomputes totals straight from the job files
// and SETS the row to match (not increment), so running it twice in a row
// gives the same result. Just don't run it after the job files have been
// cleaned up/rotated away (see jobManager.js's TTL cleanup), since at that
// point there's nothing left on disk to recompute from.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import '../src/config.js'; // side-effect: loads backend/.env via dotenv
import prisma from '../src/prismaClient.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const JOBS_DIR = path.join(__dirname, '..', 'data', 'jobs');

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function countNdjsonLines(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    return content.split('\n').filter((line) => line.trim().length > 0).length;
  } catch {
    return 0;
  }
}

async function main() {
  if (!fs.existsSync(JOBS_DIR)) {
    console.log(`No jobs directory found at ${JOBS_DIR} — nothing to backfill.`);
    await prisma.$disconnect();
    return;
  }

  const metaFiles = fs.readdirSync(JOBS_DIR).filter((f) => f.endsWith('.meta.json'));

  const totals = {
    totalSearches: 0,
    googleSearches: 0,
    catalogSearches: 0,
    totalLeads: 0,
    googleLeads: 0,
    catalogLeads: 0,
  };

  for (const file of metaFiles) {
    const meta = readJsonSafe(path.join(JOBS_DIR, file));
    if (!meta) continue;

    const source = meta.source === 'shopify_catalog' ? 'shopify_catalog' : 'google';
    totals.totalSearches += 1;
    if (source === 'shopify_catalog') totals.catalogSearches += 1;
    else totals.googleSearches += 1;

    const ndjsonPath = path.join(JOBS_DIR, file.replace(/\.meta\.json$/, '.ndjson'));
    const rawCount = fs.existsSync(ndjsonPath) ? countNdjsonLines(ndjsonPath) : 0;
    const duplicatesRemoved = meta.progress?.duplicatesRemoved || 0;
    const finalCount = Math.max(rawCount - duplicatesRemoved, 0);

    totals.totalLeads += finalCount;
    if (source === 'shopify_catalog') totals.catalogLeads += finalCount;
    else totals.googleLeads += finalCount;
  }

  console.log(`Scanned ${metaFiles.length} job file(s) in ${JOBS_DIR}.`);
  console.log('Computed historical totals:', totals);

  const row = await prisma.globalStats.upsert({
    where: { id: 1 },
    create: { id: 1, ...totals },
    update: { ...totals },
  });

  console.log('global_stats row is now:', row);
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error('Backfill failed:', err);
  await prisma.$disconnect();
  process.exit(1);
});