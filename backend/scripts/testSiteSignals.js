// SITE SIGNALS TEST (Phase 2)
//
// Run from the backend folder:
//   npm run signals:test -- https://some-store.com US
//
// Fetches the store's homepage + up to 3 about/contact pages and prints
// what the libraries found (no AI, no database writes, no API credits).

import { collectSiteSignals, toEnrichmentFields } from '../src/services/enrichment/siteSignals.js';

const [url, country = 'US'] = process.argv.slice(2);
if (!url) {
  console.error('Usage: npm run signals:test -- https://some-store.com US');
  process.exit(1);
}

const started = Date.now();
const signals = await collectSiteSignals(url, { countryCode: country.toUpperCase() });
if (!signals.ok) {
  console.error('✖', signals.error);
  process.exit(1);
}

console.log('\nPages read:');
signals.pages.forEach((p) => console.log(`  ${p.status}  ${p.ms}ms  ${p.url}`));

console.log('\nAddress:', signals.address ? `${signals.address.formatted}  (via ${signals.address.via})` : 'not found');

console.log('\nSocials:');
const socials = Object.entries(signals.companySocials);
if (!socials.length) console.log('  none found');
socials.forEach(([k, s]) => console.log(`  ${k.padEnd(15)} ${s.url}  (via ${s.via})`));

console.log('\nOwner/founder hints (unverified):');
if (!signals.ownerHints.length) console.log('  none found');
signals.ownerHints.forEach((h) => console.log(`  ${h.name} — ${h.title}  (via ${h.via}, ${h.source})`));

console.log('\nContacts on site:', signals.contacts);

const a = signals.audit;
console.log('\nTech found:', Object.entries(a.tech).filter(([, v]) => v).map(([k]) => k).join(', ') || 'none');

console.log(`\nDrawbacks (${signals.findings.length}):`);
signals.findings.forEach((f) => console.log(`  [${f.severity}] ${f.issue}\n         evidence: ${f.evidence}`));

console.log(`\nDB fields that would be saved: ${Object.keys(toEnrichmentFields(signals)).join(', ')}`);
console.log(`Done in ${Date.now() - started} ms`);