// GEMINI RESEARCH TEST (Phase 3)
//
// Run from the backend folder:
//   npm run research:test -- https://some-store.com US
//
// 1. Reads the store with Phase 2 (siteSignals, no AI).
// 2. Sends that audit to Gemini with Google Search (1 AI call).
// 3. Prints what was found, where each fact came from, and what was dropped.
// No database writes.

import { collectSiteSignals } from '../src/services/enrichment/siteSignals.js';
import { researchLead, toGeminiEnrichmentFields } from '../src/services/enrichment/geminiService.js';
import { getAiStatus } from '../src/services/ai/aiClient.js';
import { normalizeDomain } from '../src/services/dedupe.js';

const [url, country = 'US'] = process.argv.slice(2);
if (!url) {
  console.error('Usage: npm run research:test -- https://some-store.com US');
  process.exit(1);
}

const status = getAiStatus();
if (!status.enabled) {
  console.error('✖ AI enrichment is OFF. Check GEMINI_API_KEY / ENRICHMENT_ENABLED in backend/.env (or run: npm run ai:test).');
  process.exit(1);
}

const started = Date.now();
console.log(`Phase 2: reading ${url} ...`);
const signals = await collectSiteSignals(url, { countryCode: country.toUpperCase() });
if (!signals.ok) console.warn(`⚠ Site signals failed (${signals.error}). Gemini will run without the audit.`);
else console.log(`   ${signals.pages.length} page(s), ${signals.findings.length} audit finding(s).`);

const lead = {
  storeName: signals.orgName || null,
  website: signals.websiteUrl || url,
  websiteDomain: signals.domain || normalizeDomain(/^https?:/.test(url) ? url : `https://${url}`),
};

console.log(`\nPhase 3: asking ${status.model} with Google Search ...`);
const r = await researchLead({ lead, signals });
if (!r.ok) {
  console.error('✖', r.error);
  process.exit(1);
}

const src = (list) => (list || []).map((s) => `${s.url} [${s.status}]`).join('\n           ');
const d = r.data;

console.log('\nOwner:');
if (!d.owner) console.log('  not found');
else {
  console.log(`  ${d.owner.name}${d.owner.title ? ` — ${d.owner.title}` : ''}  (sources ${d.owner.sourceCheck}, matches site hint: ${d.owner.matchesSiteHint})`);
  console.log(`  sources: ${src(d.owner.sources)}`);
  for (const [k, p] of Object.entries(d.owner.profiles)) console.log(`  ${k.padEnd(10)} ${p.url}  (${p.sourceCheck})`);
}

console.log('\nExtra company socials:');
const cs = Object.entries(d.companySocials);
if (!cs.length) console.log('  none new');
cs.forEach(([k, s]) => console.log(`  ${k.padEnd(10)} ${s.url}  (${s.sourceCheck})`));

console.log(`\nEmployees (${d.employees.length}):`);
if (!d.employees.length) console.log('  none public');
d.employees.forEach((e) => console.log(`  ${e.name} — ${e.role || '?'}  (${e.sourceCheck})\n           ${src(e.sources)}`));

console.log(`\nPain points (${d.painPoints.length}):`);
d.painPoints.forEach((p) => console.log(`  [${p.basedOn}${p.key ? `:${p.key}` : ''}] ${p.issue}`));

console.log(`\nImprovements (${d.improvements.length}):`);
d.improvements.forEach((i) => console.log(`  (${i.priority}) ${i.idea}\n         why: ${i.why || '-'}`));

if (d.notFound.length) console.log(`\nNot found: ${d.notFound.join('; ')}`);
if (d.dropped.length) {
  console.log(`\nDropped by code (${d.dropped.length}):`);
  d.dropped.forEach((x) => console.log(`  - ${x}`));
}

console.log(`\nSearch queries Gemini ran: ${r.grounding.queries.join(' | ') || 'none'}`);
console.log(`Search pages returned: ${r.grounding.pages.length}`);
if (!r.grounding.searchUsed) console.warn('⚠ No search sources came back — results may be unreliable.');

const fields = toGeminiEnrichmentFields(r, signals);
console.log(`\nDB fields that would be saved: ${Object.keys(fields).join(', ')}`);
console.log(`Tokens: ${r.tokensUsed ?? '?'} | JSON schema mode: ${r.usedSchema} | Done in ${Date.now() - started} ms`);