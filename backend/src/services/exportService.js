import ExcelJS from 'exceljs';
import { ENRICHMENT_COLUMNS, mapHasData, cellsForStore } from './enrichment/enrichmentExport.js';

const BASE_COLUMNS = [
  { header: 'Store Name', key: 'storeName', width: 30 },
  { header: 'Website URL', key: 'websiteUrl', width: 40 },
  { header: 'Phone Number', key: 'phoneNumber', width: 20 },
  { header: 'Email Address', key: 'email', width: 30 },
  { header: 'Country', key: 'country', width: 20 },
  { header: 'Town', key: 'town', width: 20 },
  { header: 'Niche', key: 'niche', width: 22 },
];

// Only added when at least one row actually has ZIP-batch metadata (i.e.
// the job used the optional ZIP-codes batch search) — a normal single
// search export looks exactly as it always has, no empty extra columns.
const ZIP_COLUMNS = [
  { header: 'ZIP Code', key: 'discoveryZip', width: 14 },
  { header: 'Discovery ZIPs', key: 'discoveryZips', width: 24 },
];

// Only added when at least one row's currency-vs-country check came back
// 'uncertain' (no usable currency signal at all — e.g. no prices could be
// read off the page). A confirmed 'mismatch' never reaches here — those
// rows are already dropped in scrapeOrchestrator.js — and a clean search
// where every row 'match'ed exports exactly as it always has, no extra
// column. See extractors.js's checkCurrencyMatchesCountry for what these
// verdicts mean.
// Custom Query lead type (see leadFocusService.js): every column is still
// exported, only the order changes so the focus contact comes right after
// the business name (Email first for email marketing, Phone first otherwise).
function orderColumnsForFocus(columns, leadFocus) {
  if (leadFocus !== 'email') return columns;
  const emailCol = columns.find((c) => c.key === 'email');
  const rest = columns.filter((c) => c.key !== 'email');
  const nameIdx = rest.findIndex((c) => c.key === 'storeName');
  rest.splice(nameIdx + 1, 0, emailCol);
  return rest;
}

const LOCATION_CHECK_COLUMN = [{ header: 'Location Check', key: 'locationCheck', width: 26 }];

// 1 -> A, 26 -> Z, 27 -> AA ...
function columnLetter(n) {
  let s = '';
  let x = n;
  while (x > 0) {
    const r = (x - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    x = Math.floor((x - 1) / 26);
  }
  return s;
}

function addLeadsSheet(workbook, sheetName, stores, countryLabel, town, niche, mode, leadFocus = null, enrichmentMap = null) {
  const includeZipColumns = stores.some((s) => s.discoveryZip || (s.discoveryZips && s.discoveryZips.length));
  const includeLocationCheckColumn = stores.some((s) => s.locationMatch === 'uncertain');
  const includeEnrichmentColumns = mapHasData(enrichmentMap);
  const columns = [
    ...orderColumnsForFocus(BASE_COLUMNS, leadFocus),
    ...(includeZipColumns ? ZIP_COLUMNS : []),
    ...(includeLocationCheckColumn ? LOCATION_CHECK_COLUMN : []),
    // Phase 8: AI insight columns — only when at least one lead of this job
    // was actually enriched, so an export without insights looks exactly as
    // it always has (no empty extra columns).
    ...(includeEnrichmentColumns ? ENRICHMENT_COLUMNS : []),
  ];

  const sheet = workbook.addWorksheet(sheetName);
  sheet.columns = columns;

  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1F2937' },
  };

  // mode "numbers" (default): only rows that have a real phone number.
  // mode "all": every scraped row, including "Not found" phone/email.
  const rowsToExport =
    mode === 'all'
      ? stores
      : stores.filter((store) => store.phoneNumber && store.phoneNumber !== 'Not found');

  rowsToExport.forEach((store) => {
    const phoneNumber = store.phoneNumberIsBestGuess
      ? `${store.phoneNumber} (other country — not a confirmed ${countryLabel || 'target-country'} number)`
      : store.phoneNumber;

    const insight = includeEnrichmentColumns ? cellsForStore(enrichmentMap, store) : null;

    sheet.addRow({
      ...(insight || {}),
      storeName: store.storeName,
      websiteUrl: store.websiteUrl,
      phoneNumber,
      email: store.email,
      country: countryLabel || 'Not specified',
      town: town || 'Not specified',
      niche: niche || 'Not specified',
      discoveryZip: store.discoveryZip || '',
      discoveryZips: (store.discoveryZips || []).join(', '),
      locationCheck:
        store.locationMatch === 'uncertain' ? "Couldn't verify — check manually" : '',
    });
  });

  // Long AI text (drawbacks, pitch points...) wraps inside its cell instead of
  // running off to the right.
  if (includeEnrichmentColumns) {
    ENRICHMENT_COLUMNS.forEach((col) => {
      sheet.getColumn(col.key).alignment = { vertical: 'top', wrapText: true };
    });
  }

  // More than 26 columns would need "AA", "AB"... — build the letter properly.
  const lastCol = columnLetter(columns.length);
  sheet.autoFilter = { from: 'A1', to: `${lastCol}1` };
  return sheet;
}

// mode: "numbers" (default) exports only rows with a found phone number;
// "all" exports every scraped row, "Not found" phone/email included.
export async function buildExcelBuffer(stores, searchMeta = {}, sheetTitle = 'Shopify Leads', mode = 'numbers') {
  const { countryName = '', countryCode = '', town = '', productType = '', leadFocus = null, enrichmentMap = null } = searchMeta;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Shopify Leads Scraper';
  workbook.created = new Date();

  const countryLabel = [countryName, countryCode].filter(Boolean).join(' ');

  addLeadsSheet(workbook, sheetTitle || 'Shopify Leads', stores, countryLabel, town, productType, mode, leadFocus, enrichmentMap);

  const buffer = await workbook.xlsx.writeBuffer();
  return buffer;
}

export default { buildExcelBuffer };