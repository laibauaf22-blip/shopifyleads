// Shared helper for turning a job's search parameters into a human-readable
// label — used for BOTH the exported .xlsx filename and the Excel sheet
// (tab) name, so a user who has downloaded several files can tell them
// apart at a glance: which source (Google vs Shopify Catalog) and which
// niche/country/town each one came from.

export function slugifyPart(value) {
  if (!value || typeof value !== 'string') return '';
  return value
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

export function buildSearchLabelParts(job) {
  const countryPart = slugifyPart(job.countryName) || (job.countryCode ? job.countryCode.replace('+', '') : '');
  const townPart = slugifyPart(job.zipCode); // "zipCode" field is actually used as the Town search term
  // Optional ZIP-batch search: no single town, so label with the count instead.
  const zipBatchPart = job.zipCodes?.length ? `${job.zipCodes.length}zips` : '';

  if (job.source === 'shopify_catalog') {
    const nichePart = slugifyPart(job.productType);
    return ['catalog', countryPart, townPart, zipBatchPart, nichePart].filter(Boolean);
  }
  // Custom Query page (source: "custom_query") — label with the user's own
  // typed search term instead of a Shopify niche, so a "custom" job is
  // instantly recognizable in the sheet/filename list next to the
  // "google"/"catalog" ones, e.g. "shopify-leads-custom-uk-london-dentist-...".
  if (job.source === 'custom_query') {
    const queryPart = slugifyPart(job.customQuery);
    return ['custom', countryPart, townPart, zipBatchPart, queryPart].filter(Boolean);
  }
  const nichePart = slugifyPart(job.productType);
  return ['google', countryPart, townPart, zipBatchPart, nichePart].filter(Boolean);
}

// Full export filename, e.g. "shopify-leads-google-uk-london-skincare-with-numbers-2026-08-19-7cc65ad8.xlsx"
// or "shopify-leads-catalog-uk-london-perfume-all-2026-08-19-01fbcdaf.xlsx".
// `mode` ("all" | "numbers") gets its own suffix so a user who downloads
// both variants for the same job doesn't have one overwrite the other.
export function buildExportFilename(job, mode = 'numbers') {
  const parts = ['shopify-leads', ...buildSearchLabelParts(job)];

  parts.push(mode === 'all' ? 'all' : 'with-numbers');
  parts.push(new Date().toISOString().slice(0, 10));
  parts.push(job.id.slice(0, 8));

  return `${parts.filter(Boolean).join('-')}.xlsx`;
}

export function buildSheetTitle(job) {
  const raw = buildSearchLabelParts(job).join(' ') || 'Shopify Leads';
  const safe = raw.replace(/[:\\/?*[\]]/g, '-');
  return safe.length > 31 ? safe.slice(0, 31) : safe;
}

export default { slugifyPart, buildSearchLabelParts, buildExportFilename, buildSheetTitle };