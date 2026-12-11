// FULL ENRICHMENT TEST (Phase 2 + 3 + 4)
//
// Run from the backend folder:
//   npm run enrich:test -- https://some-store.com US
//   npm run enrich:test -- https://some-store.com US --no-ai   (library + verifier only)
//
// Library signals -> Gemini research -> verifier. Prints only what passed
// verification, with confidence, plus everything that was rejected and why.
// No database writes.

import { collectSiteSignals } from '../src/services/enrichment/siteSignals.js';
import { researchLead } from '../src/services/enrichment/geminiService.js';
import { verifyEnrichment } from '../src/services/enrichment/verifier.js';
import { getAiStatus } from '../src/services/ai/aiClient.js';
import { normalizeDomain } from '../src/services/dedupe.js';

const args = process.argv.slice(2);
const noAi = args.includes('--no-ai');
const [url, country = 'US'] = args.filter((a) => !a.startsWith('--'));
if (!url) {
  console.error('Usage: npm run enrich:test -- https://some-store.com US [--no-ai]');
  process.exit(1);
}

const started = Date.now();
console.log(`Phase 2: reading ${url} ...`);
const signals = await collectSiteSignals(url, { countryCode: country.toUpperCase() });
console.log(signals.ok ? `   ok (${signals.pages.length} pages)` : `   ✖ ${signals.error}`);

const lead = {
  storeName: signals.orgName || null,
  website: signals.websiteUrl || url,
  websiteDomain: signals.domain || normalizeDomain(/^https?:/.test(url) ? url : `https://${url}`),
};

let research = null;
if (noAi) console.log('Phase 3: skipped (--no-ai)');
else if (!getAiStatus().enabled) console.log('Phase 3: skipped (AI enrichment is OFF)');
else {
  console.log('Phase 3: Gemini + Google Search ...');
  research = await researchLead({ lead, signals });
  console.log(research.ok ? `   ok (${research.tokensUsed ?? '?'} tokens)` : `   ✖ ${research.error}`);
}

console.log('Phase 4: verifying ...');
const v = await verifyEnrichment({ lead, signals, research });
const f = v.fields;
const tag = (x) => `${x.confidence} ${x.label}`;

console.log(`\n=== RESULT: ${v.status.toUpperCase()} — overall confidence ${v.confidence ?? '-'} ===`);
if (v.status === 'failed') {
  console.error('✖', v.report.error);
  process.exit(1);
}

console.log('\nAddress:', f.address ? `${f.address.formatted}  [${tag(f.address)}]` : 'not found');

console.log('\nOwner:');
if (!f.owner) console.log('  not found / not verified');
else {
  console.log(`  ${f.owner.name}${f.owner.title ? ` — ${f.owner.title}` : ''}  [${tag(f.owner)}, ${f.owner.origin}]`);
  console.log(`  why: ${f.owner.why.join('; ')}`);
  for (const [k, p] of Object.entries(f.owner.profiles)) console.log(`  ${k.padEnd(10)} ${p.url}  [${tag(p)}]`);
}

console.log('\nCompany socials:');
const cs = Object.entries(f.companySocials || {});
if (!cs.length) console.log('  none verified');
cs.forEach(([k, s]) => console.log(`  ${k.padEnd(10)} ${s.url}  [${tag(s)}]`));

console.log(`\nEmployees (${(f.employees || []).length}):`);
(f.employees || []).forEach((e) => console.log(`  ${e.name} — ${e.role || '?'}  [${tag(e)}]`));

console.log(`\nDrawbacks (${f.drawbacks.length}):`);
f.drawbacks.forEach((d) => console.log(`  [${d.origin}] ${d.issue}  [${tag(d)}]`));

console.log(`\nImprovements (${(f.improvements || []).length}):`);
(f.improvements || []).forEach((i) => console.log(`  (${i.priority}) ${i.idea}`));

const ver = f.sources.verification;
console.log('\nContacts on site:', ver.contacts);
console.log(`\nLinks checked (${ver.checkedUrls.length}):`);
ver.checkedUrls.forEach((c) => console.log(`  ${c.alive === true ? '✔' : c.alive === false ? '✖' : '?'} ${c.url}  (${c.reason})`));

console.log(`\nRejected (${ver.rejected.length}):`);
ver.rejected.forEach((r) => console.log(`  - ${r.item}: ${r.value} — ${r.reason}`));

console.log(`\nDB fields that would be saved: ${Object.keys(f).join(', ')}`);
console.log(`Done in ${Date.now() - started} ms`);