// SERPER KEY USAGE RESET SCRIPT
//
// As of the fingerprint-based rewrite of serperKeyManager.js, usage is
// tracked per KEY VALUE (a short hash of the key itself), not per its
// position in SERPER_API_KEYS. That means simply swapping an exhausted
// key's VALUE for a fresh one now resets its usage automatically — you
// no longer need to run this script after a normal key swap.
//
// This script is still useful for two less-common cases:
//   1. Wiping ALL persisted usage (e.g. you want to re-verify real
//      remaining balances from scratch, or Redis has stale data you don't
//      trust) — run with no arguments.
//   2. Force-zeroing a SPECIFIC currently-configured key's usage without
//      changing its value (e.g. you know Serper's dashboard shows more
//      credits left than our local count assumed) — run with its 1-based
//      position(s) as shown on the admin dashboard.
//
// Usage (from the backend/ folder):
//   node scripts/resetSerperKeyUsage.js            # reset every key
//   node scripts/resetSerperKeyUsage.js 1 2         # reset Key #1 and Key #2

import config from '../src/config.js'; // side-effect: loads backend/.env via dotenv
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { isRedisConfigured, getRedisClient } from '../src/services/redisClient.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_FILE = path.join(__dirname, '..', 'data', 'serperKeyState.json');
const REDIS_KEY = 'serper:key-state';

// Must match keyId() in serperKeyManager.js exactly, so the fingerprint
// this script clears is the same one the running app looks up.
function keyId(key) {
  return crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);
}

const KEYS = config.serperApiKeys;

async function loadState() {
  if (isRedisConfigured()) {
    const client = getRedisClient();
    const raw = await client.get(REDIS_KEY);
    if (raw) return { state: JSON.parse(raw), source: 'redis' };
  }
  try {
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    return { state: JSON.parse(raw), source: 'file' };
  } catch {
    return { state: { usage: {}, activeIndex: 0 }, source: 'none' };
  }
}

async function saveState(state, source) {
  if (source === 'redis' || isRedisConfigured()) {
    const client = getRedisClient();
    await client.set(REDIS_KEY, JSON.stringify(state));
    return 'redis';
  }
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state));
  return 'file';
}

async function main() {
  if (KEYS.length === 0) {
    console.log('No SERPER_API_KEYS/SERPER_API_KEY configured — nothing to reset.');
    process.exit(0);
  }

  // 1-based positions as shown on the admin dashboard ("Key #1", "Key #2"...)
  const oneBasedArgs = process.argv.slice(2).map((n) => parseInt(n, 10)).filter(Number.isFinite);

  const { state, source } = await loadState();
  state.usage = state.usage || {};

  if (oneBasedArgs.length === 0) {
    console.log('No key numbers given — resetting usage for ALL keys.');
    state.usage = {};
    state.activeIndex = 0;
  } else {
    for (const oneBased of oneBasedArgs) {
      const idx = oneBased - 1;
      if (idx < 0 || idx >= KEYS.length) {
        console.log(`Key #${oneBased}: no such key currently configured — skipped.`);
        continue;
      }
      const id = keyId(KEYS[idx]);
      const before = state.usage[id] || 0;
      state.usage[id] = 0;
      console.log(`Key #${oneBased}: usage reset ${before} -> 0`);
    }
    // If the currently-active pointer was sitting past a now-reset key,
    // bring it back so getActiveKey() picks the lowest-index usable key
    // again instead of skipping straight to wherever it happened to be.
    state.activeIndex = 0;
  }

  const savedTo = await saveState(state, source);
  console.log(`Saved to ${savedTo}. Restart the app (or it'll pick this up within ~15s) for it to take effect.`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to reset Serper key usage:', err);
  process.exit(1);
});