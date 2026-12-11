import { google } from 'googleapis';
import config from '../config.js';
import logger from '../utils/logger.js';
import { buildSearchLabelParts } from '../utils/labelBuilder.js';
import { ENRICHMENT_HEADERS, ENRICHMENT_COLUMNS, getEnrichmentExportMap, mapHasData, cellsForStore } from './enrichment/enrichmentExport.js';

// Same column order as exportService.js's .xlsx export, so the sheet and
// the downloaded file always look identical. "ZIP Code" and "Niche" are
// always present (falling back to "Not specified") rather than only
// appearing sometimes, since every search block in the sheet is its own
// header row lower down the same tab — keeping the column count fixed
// means every block lines up under the same columns.
const HEADER_ROW = ['Store Name', 'Website URL', 'Phone Number', 'Email Address', 'Country', 'Town', 'ZIP Code', 'Niche'];

// Colors for the two "marker" rows that separate one export/search batch
// from the next — the label line (e.g. "Export (Numbers Only): ...") and
// the header row right under it (Store Name, Website URL, ...). Making
// these prominent means you can tell at a glance where new data starts.
// Brand-matched to the app's own violet/teal palette (styles.css --teal,
// --violet-light) instead of the old plain navy/gold, so an exported sheet
// reads as "this app's" output rather than a generic spreadsheet.
const MARKER_ROW_COLOR = { red: 0.427, green: 0.290, blue: 1.0 }; // brand violet (--teal, #6d4aff)
const MARKER_ROW_TEXT = { red: 1, green: 1, blue: 1 }; // white text
const HEADER_ROW_COLOR = { red: 0.945, green: 0.933, blue: 1.0 }; // --violet-light (#f1eeff)
const HEADER_ROW_TEXT = { red: 0.082, green: 0.059, blue: 0.180 }; // --ink (#150f2e)
const GRID_BORDER_COLOR = { red: 0.85, green: 0.83, blue: 0.93 }; // soft violet-grey, echoes --line
const BAND_COLOR = { red: 0.973, green: 0.965, blue: 1.0 }; // --bg (#f7f5ff), alternate row tint

// Fixed pixel widths for each of the 8 columns — set once per tab so long
// values (full URLs, emails) are actually readable instead of getting
// clipped to a sliver, which is what made the sheet hard to scan before.
const COLUMN_WIDTHS = [200, 240, 150, 220, 150, 130, 120, 170];

// Phase 8: header + widths of the AI insight columns (I onwards). They are written
// ONLY by the on-demand export (exportJobResults) when the job has enriched
// leads. The live rows and the auto "final results" block keep the 8 columns
// above, because enrichment finishes after scraping.
const ENRICHED_HEADER_ROW = [...HEADER_ROW, ...ENRICHMENT_HEADERS];
const ENRICHED_COLUMN_WIDTHS = [...COLUMN_WIDTHS, ...ENRICHMENT_COLUMNS.map((c) => Math.round(c.width * 7))];

// Bug fix: `new Date().toLocaleString()` (no args) renders in the SERVER's
// timezone (UTC on Render/Vercel), not the user's — so a 3:00 PM PKT search
// was being written into the sheet as ~10:00 AM, silently flipping AM/PM
// and the hour. Every timestamp written to a sheet now goes through this
// helper instead, pinned to Pakistan time with an explicit 12-hour clock.
const SHEET_TIMEZONE = 'Asia/Karachi';

function formatSheetTimestamp(date = new Date()) {
  return date.toLocaleString('en-US', {
    timeZone: SHEET_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

let sheetsClient = null;

// Per-(spreadsheetId + tabName) caches, since we can now target ANY sheet
// the service account has been shared on (a user's own sheet), not just the
// single default one from GOOGLE_SHEETS_ID. Keyed by `${spreadsheetId}::${tabName}`.
const ensuredTabs = new Set();
const sheetIdCache = new Map();

// True if the app has Google service-account credentials configured at
// all — independent of whether a default GOOGLE_SHEETS_ID is also set.
// This is what actually gates "can we write to ANY sheet" (including a
// user-pasted one); isEnabled() below is kept for the old default-sheet
// behavior (live auto-sync to the single .env-configured sheet).
export function isServiceAccountConfigured() {
  return !!(config.googleServiceAccountEmail && config.googlePrivateKey);
}

function isEnabled() {
  return !!(config.googleSheetsId && isServiceAccountConfigured());
}

// The service account's own email — safe to expose to the frontend (it's
// not a secret, it's what a user shares their sheet WITH, the same way
// you'd share a sheet with any other Google account for Editor access).
export function getServiceAccountEmail() {
  return config.googleServiceAccountEmail || '';
}

// With valueInputOption "USER_ENTERED", Google Sheets tries to parse cell
// text the same way a human typing it would — and a leading "+" (e.g.
// "+1 780-674-2053") reads to Sheets like the start of a formula (same as
// typing "+A1"), which throws #ERROR!. Stripping the "+" keeps the digits
// intact and avoids that, while leaving every other export/xlsx column
// untouched (this is Sheets-only formatting).
function stripPlusForSheet(phone) {
  if (!phone) return phone;
  return phone.replace(/\+/g, '');
}

// The "ZIP Code" column: when a job used the optional ZIP-codes batch
// search, each store carries the specific ZIP(s) that found it
// (store.discoveryZip / store.discoveryZips, set in scrapeOrchestrator.js).
// Falls back to "Not specified" for a normal (non-batch) search, same as
// Country/Town already do.
function resolveZipValue(store) {
  if (store.discoveryZips && store.discoveryZips.length > 1) {
    return store.discoveryZips.join(', ');
  }
  if (store.discoveryZip) return store.discoveryZip;
  return 'Not specified';
}

// The "Niche" column: the Shopify niche the user picked in the search form
// (sent to the backend as job.productType — see SearchForm.jsx). Empty for
// searches run with "No niche filter" selected.
//
// Custom Query page (source: "custom_query") has no niche at all — it
// shows the user's own typed search term instead, clearly labelled so it
// isn't mistaken for a Shopify niche when scanning the sheet.
function resolveNicheValue(job) {
  if (job.source === 'custom_query') {
    return job.customQuery ? `Custom query: ${job.customQuery}` : 'Not specified';
  }
  return job.productType || 'Not specified';
}

// Builds the extra "User: Name (email)" banner row shown right above a
// search's own label row, so every block in the sheet is clearly tagged
// with who ran that search. Returns null for guest jobs (no user attached)
// so the sheet looks exactly as it did before this feature existed.
function buildUserLabelRow(job) {
  if (!job?.userEmail && !job?.userName) return null;
  const namePart = job.userName || 'Unknown user';
  const emailPart = job.userEmail ? ` (${job.userEmail})` : '';
  return [`User: ${namePart}${emailPart}`];
}

// Google Sheets tab titles can't contain [ ] * ? / \ : , can't be blank,
// and are capped at 100 characters. This turns a user's display name (or
// email, as a fallback) into something safe to use as a tab title.
function sanitizeTabName(raw) {
  if (!raw) return null;
  const cleaned = raw
    .replace(/[[\]*?/\\:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  return cleaned || null;
}

// Decides which TAB a job's rows should be written into.
//
// Every logged-in user now gets their own tab, named after them, inside
// the shared default spreadsheet — created automatically the first time
// they ever scrape (or manually export), exactly like any tab you'd add
// by hand. That's how the mixed-together single "Leads" tab is avoided:
// Laiba's leads land in a "Laiba" tab, Ahmad's in an "Ahmad" tab, etc.,
// and every later search from that same user keeps appending to their own
// tab, not creating a new one each time.
//
// Falls back to the single default tab name (config.googleSheetsTabName,
// e.g. "Leads") in two cases:
//   1. Guest jobs (no logged-in user at all) — unchanged from before.
//   2. isCustomTarget = true — used when a user pasted their OWN external
//      sheet link (a totally separate spreadsheet just for them); there's
//      no point splitting that further by name since the whole spreadsheet
//      already belongs to just that one user.
function resolveTabName(job, isCustomTarget = false) {
  if (isCustomTarget) return config.googleSheetsTabName;
  const label = sanitizeTabName(job?.userName) || sanitizeTabName(job?.userEmail);
  return label || config.googleSheetsTabName;
}

function getClient() {
  if (sheetsClient) return sheetsClient;

  const auth = new google.auth.JWT({
    email: config.googleServiceAccountEmail,
    key: config.googlePrivateKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  sheetsClient = google.sheets({ version: 'v4', auth });
  return sheetsClient;
}

// Pulls the spreadsheet ID out of a full Google Sheets URL, e.g.
// "https://docs.google.com/spreadsheets/d/1AbC.../edit#gid=0" -> "1AbC...".
// Also accepts a bare ID typed/pasted directly (no slashes) as-is.
export function extractSpreadsheetId(input) {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match) return match[1];

  // Bare ID pasted directly (no URL at all) — IDs are alphanumeric/-/_ and
  // don't contain "/", "?", or spaces.
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;

  return null;
}

// Confirms the service account can actually see + write to this
// spreadsheet (i.e. the user really shared it, with Editor access) before
// we try to use it for a job's export. Returns a small result object
// instead of throwing, so the controller can turn it into a clean 4xx.
export async function validateSheetAccess(spreadsheetId) {
  if (!isServiceAccountConfigured()) {
    return { ok: false, reason: 'not_configured' };
  }
  if (!spreadsheetId) {
    return { ok: false, reason: 'invalid_url' };
  }

  try {
    const sheets = getClient();
    const meta = await sheets.spreadsheets.get({
      spreadsheetId,
      fields: 'properties.title',
    });
    return { ok: true, title: meta.data.properties?.title || 'Untitled spreadsheet' };
  } catch (err) {
    const status = err?.code || err?.response?.status;
    if (status === 404) return { ok: false, reason: 'not_found' };
    if (status === 403) return { ok: false, reason: 'no_access', serviceAccountEmail: getServiceAccountEmail() };
    logger.warn(`[sheets] validateSheetAccess failed for ${spreadsheetId}: ${err.message}`);
    return { ok: false, reason: 'unknown' };
  }
}

// Creates the target tab (e.g. "Leads") if it doesn't exist yet. Safe to
// call repeatedly — swallows the "already exists" error.
async function ensureSheetExists(spreadsheetId, tabName) {
  const cacheKey = `${spreadsheetId}::${tabName}`;
  if (ensuredTabs.has(cacheKey)) return;
  const sheets = getClient();
  try {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          {
            addSheet: {
              properties: { title: tabName },
            },
          },
        ],
      },
    });
    logger.info(`[sheets] Created tab "${tabName}" in spreadsheet ${spreadsheetId}.`);
  } catch (err) {
    // 400 "already exists" is expected on every run after the first —
    // anything else is worth logging.
    const alreadyExists = err?.errors?.[0]?.message?.includes('already exists');
    if (!alreadyExists) {
      logger.warn(`[sheets] Could not ensure tab exists: ${err.message}`);
    }
  }
  ensuredTabs.add(cacheKey);
  await applyColumnLayout(spreadsheetId, tabName);
}

// Runs once per tab (guarded by the same ensuredTabs cache as
// ensureSheetExists, which always calls this right after it) — sets
// sensible column widths and a clean, non-wrapping cell style so every
// block written later (headers, markers, data) lines up neatly instead of
// showing truncated URLs/emails in default-width columns.
async function applyColumnLayout(spreadsheetId, tabName) {
  try {
    const sheets = getClient();
    const sheetId = await getSheetId(spreadsheetId, tabName);
    const numCols = ENRICHED_HEADER_ROW.length;

    const widthRequests = ENRICHED_COLUMN_WIDTHS.map((pixelSize, index) => ({
      updateDimensionProperties: {
        range: { sheetId, dimension: 'COLUMNS', startIndex: index, endIndex: index + 1 },
        properties: { pixelSize },
        fields: 'pixelSize',
      },
    }));

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          ...widthRequests,
          // Clip instead of wrap so a long URL/email never balloons a
          // row's height — keeps every row a uniform, scannable size.
          {
            repeatCell: {
              range: { sheetId, startColumnIndex: 0, endColumnIndex: numCols },
              cell: { userEnteredFormat: { wrapStrategy: 'CLIP', verticalAlignment: 'MIDDLE' } },
              fields: 'userEnteredFormat(wrapStrategy,verticalAlignment)',
            },
          },
          // Center the short, fixed-shape columns (Phone Number, ZIP
          // Code) so they don't sit stranded at the left of a wide column.
          {
            repeatCell: {
              range: { sheetId, startColumnIndex: 2, endColumnIndex: 3 },
              cell: { userEnteredFormat: { horizontalAlignment: 'CENTER' } },
              fields: 'userEnteredFormat.horizontalAlignment',
            },
          },
          {
            repeatCell: {
              range: { sheetId, startColumnIndex: 6, endColumnIndex: 7 },
              cell: { userEnteredFormat: { horizontalAlignment: 'CENTER' } },
              fields: 'userEnteredFormat.horizontalAlignment',
            },
          },
        ],
      },
    });
  } catch (err) {
    // Cosmetic only — never let a layout hiccup block the actual write.
    logger.warn(`[sheets] Failed to apply column layout for tab "${tabName}": ${err.message}`);
  }
}

// Looks up the numeric sheetId (gid) for the target tab — formatting
// requests (batchUpdate/repeatCell) need this, unlike values.append which
// works off the tab's name. Cached per spreadsheet+tab for the life of the
// process.
async function getSheetId(spreadsheetId, tabName) {
  const cacheKey = `${spreadsheetId}::${tabName}`;
  if (sheetIdCache.has(cacheKey)) return sheetIdCache.get(cacheKey);
  try {
    const sheets = getClient();
    const meta = await sheets.spreadsheets.get({
      spreadsheetId,
      fields: 'sheets.properties',
    });
    const match = meta.data.sheets?.find((s) => s.properties.title === tabName);
    const resolved = match ? match.properties.sheetId : 0;
    sheetIdCache.set(cacheKey, resolved);
    return resolved;
  } catch (err) {
    logger.warn(`[sheets] Could not resolve sheetId, defaulting to 0: ${err.message}`);
    sheetIdCache.set(cacheKey, 0);
    return 0;
  }
}

// Pulls the first row number out of an append response's updatedRange
// (e.g. "Leads!A5:F12" -> 5), so we know exactly which rows in the batch
// we just wrote correspond to the label line and the header line.
function parseStartRow(updatedRange) {
  if (!updatedRange) return null;
  const match = updatedRange.match(/![A-Za-z]+(\d+):/);
  return match ? parseInt(match[1], 10) : null;
}

async function appendRows(rows, spreadsheetId, tabName) {
  if (!isServiceAccountConfigured() || !spreadsheetId) return null;
  try {
    await ensureSheetExists(spreadsheetId, tabName);
    const sheets = getClient();
    const res = await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `${tabName}!A:AZ`,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: rows },
    });
    return res;
  } catch (err) {
    // Never let a Sheets hiccup break the actual scrape job.
    logger.warn(`[sheets] Failed to append to spreadsheet ${spreadsheetId}: ${err.message}`);
    return null;
  }
}

// Colors the label row(s) — e.g. the optional "User: Name (email)" row
// plus the "Search: ... — timestamp" row right under it — and the header
// row right under those, so every new batch of data is visually obvious as
// soon as it lands in the sheet. markerStartRow/markerEndRow cover ONE row
// (just the search label, guest jobs) or TWO rows (user row + search
// label, logged-in jobs) — both get the same brand-violet banner treatment
// so a job's "who searched this" and "what was searched" always read as
// one connected block.
//
// dataRowCount (optional): when this batch's data rows were written in the
// same call (exportJobResults / writeFinalResults, which know the row
// count up front), also boxes that data block in a light grid border and
// bands it with alternating white/lavender rows — turning it into a clean
// little "table" instead of plain unstyled cells. Left at 0 for
// writeSearchHeader, which writes only the header before any leads exist.
async function highlightMarkerRows(spreadsheetId, tabName, markerStartRow, markerEndRow, headerRowNumber, dataRowCount = 0, columnCount = HEADER_ROW.length) {
  if (!markerStartRow || !markerEndRow || !headerRowNumber) return;
  try {
    const sheets = getClient();
    const sheetId = await getSheetId(spreadsheetId, tabName);
    const numCols = columnCount;

    const requests = [
      // Merge each marker row (the "User: ..." line, and the "Search: /
      // Export: ..." line) into ONE full-width cell spanning every column.
      // Without this, long text (a name + email, or a multi-part search
      // label) got visually clipped at column A's edge — the wide CLIP
      // wrap style set on data columns (applyColumnLayout, above) stops
      // text from overflowing into the empty cells beside it the way it
      // used to. Merging gives each label line the full row's width to
      // display in, so it always fits.
      {
        mergeCells: {
          range: {
            sheetId,
            startRowIndex: markerStartRow - 1,
            endRowIndex: markerEndRow,
            startColumnIndex: 0,
            endColumnIndex: numCols,
          },
          mergeType: 'MERGE_ROWS',
        },
      },
      {
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: markerStartRow - 1,
            endRowIndex: markerEndRow,
            startColumnIndex: 0,
            endColumnIndex: numCols,
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: MARKER_ROW_COLOR,
              textFormat: { bold: true, foregroundColor: MARKER_ROW_TEXT, fontSize: 11 },
              verticalAlignment: 'MIDDLE',
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment)',
        },
      },
      {
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: headerRowNumber - 1,
            endRowIndex: headerRowNumber,
            startColumnIndex: 0,
            endColumnIndex: numCols,
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: HEADER_ROW_COLOR,
              textFormat: { bold: true, foregroundColor: HEADER_ROW_TEXT, fontSize: 10 },
              verticalAlignment: 'MIDDLE',
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment)',
        },
      },
      // Box the marker+header block in the same violet, so "who searched
      // this / what was searched / column labels" reads as one card.
      {
        updateBorders: {
          range: {
            sheetId,
            startRowIndex: markerStartRow - 1,
            endRowIndex: headerRowNumber,
            startColumnIndex: 0,
            endColumnIndex: numCols,
          },
          top: { style: 'SOLID_MEDIUM', color: MARKER_ROW_COLOR },
          bottom: { style: 'SOLID_MEDIUM', color: MARKER_ROW_COLOR },
          left: { style: 'SOLID_MEDIUM', color: MARKER_ROW_COLOR },
          right: { style: 'SOLID_MEDIUM', color: MARKER_ROW_COLOR },
        },
      },
    ];

    if (dataRowCount > 0) {
      const dataStartIndex = headerRowNumber; // 0-indexed: right after the header row
      const dataEndIndex = headerRowNumber + dataRowCount;

      // Light grid lines around and between the data rows — a plain,
      // legible table instead of borderless cells running into each other.
      requests.push({
        updateBorders: {
          range: {
            sheetId,
            startRowIndex: dataStartIndex,
            endRowIndex: dataEndIndex,
            startColumnIndex: 0,
            endColumnIndex: numCols,
          },
          bottom: { style: 'SOLID', color: GRID_BORDER_COLOR },
          left: { style: 'SOLID', color: GRID_BORDER_COLOR },
          right: { style: 'SOLID', color: GRID_BORDER_COLOR },
          innerHorizontal: { style: 'SOLID', color: GRID_BORDER_COLOR },
        },
      });

      // Alternate white / soft-lavender rows so a long block of leads
      // stays easy to scan across, matching the app's own --bg tint.
      requests.push({
        addBanding: {
          bandedRange: {
            range: {
              sheetId,
              startRowIndex: dataStartIndex,
              endRowIndex: dataEndIndex,
              startColumnIndex: 0,
              endColumnIndex: numCols,
            },
            rowProperties: {
              firstBandColor: { red: 1, green: 1, blue: 1 },
              secondBandColor: BAND_COLOR,
            },
          },
        },
      });
    }

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests },
    });
  } catch (err) {
    // Formatting is cosmetic — never let it break the actual write.
    logger.warn(`[sheets] Failed to highlight marker rows: ${err.message}`);
  }
}

/**
 * Called once, right when a job starts. Writes a blank separator row, a
 * human-readable "search query" line, and a fresh header row — so every
 * new search is visually grouped in the sheet, with the query on top and
 * that search's leads listed underneath it as they're found.
 *
 * Kept for the default (.env) sheet's live-streaming use case; not used by
 * the per-user "paste your sheet link" export flow (that uses
 * exportJobResults instead, which writes one final batch).
 */
export async function writeSearchHeader(job) {
  if (!isEnabled()) return;

  const labelParts = buildSearchLabelParts(job);
  const queryLabel = labelParts.join(' / ') || 'Shopify Leads Search';
  const timestamp = formatSheetTimestamp();

  // Only present for logged-in users — guest jobs keep the original
  // 2-row banner (spacer + search line) exactly as before.
  const userRow = buildUserLabelRow(job);
  const labelRows = [
    [], // blank spacer row between searches
    ...(userRow ? [userRow] : []),
    [`Search: ${queryLabel} — started ${timestamp}`],
    HEADER_ROW,
  ];

  const tabName = resolveTabName(job);
  const res = await appendRows(labelRows, config.googleSheetsId, tabName);

  const startRow = parseStartRow(res?.data?.updates?.updatedRange);
  if (startRow) {
    const headerRowNumber = startRow + labelRows.length - 1;
    await highlightMarkerRows(config.googleSheetsId, tabName, startRow + 1, headerRowNumber - 1, headerRowNumber);
  }
}

/**
 * Called once per scraped store, live, as results come in.
 *
 * Only writes a row when the store actually has a phone number — same
 * "numbers" criteria already used by the manual Export button's default
 * mode (see exportJobResults() below). A store scraped with no phone found
 * ("Not found") is intentionally skipped here so the live-synced sheet only
 * ever fills up with usable leads, not empty rows. This does NOT affect the
 * in-app Results table or the manual Export button (which still offers
 * both "Numbers Only" and "All Data" — untouched), only this automatic
 * live-append path to the linked Google Sheet.
 */
export async function appendLead(job, store) {
  if (!isEnabled()) return;
  if (!store.phoneNumber || store.phoneNumber === 'Not found') return;

  const countryLabel = [job.countryName, job.countryCode].filter(Boolean).join(' ');
  const phoneNumber = store.phoneNumberIsBestGuess
    ? `${store.phoneNumber} (other country — not a confirmed ${countryLabel || 'target-country'} number)`
    : store.phoneNumber;

  await appendRows(
    [
      [
        store.storeName || '',
        store.websiteUrl || '',
        stripPlusForSheet(phoneNumber) || '',
        store.email || '',
        countryLabel || 'Not specified',
        job.zipCode || 'Not specified',
        resolveZipValue(store),
        resolveNicheValue(job),
      ],
    ],
    config.googleSheetsId,
    resolveTabName(job)
  );
}

function buildDataRows(job, rows, enrichmentMap = null) {
  const withInsights = mapHasData(enrichmentMap);
  const countryLabel = [job.countryName, job.countryCode].filter(Boolean).join(' ');
  return rows.map((store) => {
    const phoneNumber = store.phoneNumberIsBestGuess
      ? `${store.phoneNumber} (other country — not a confirmed ${countryLabel || 'target-country'} number)`
      : store.phoneNumber;
    return [
      store.storeName || '',
      store.websiteUrl || '',
      stripPlusForSheet(phoneNumber) || '',
      store.email || '',
      countryLabel || 'Not specified',
      job.zipCode || 'Not specified',
      resolveZipValue(store),
      resolveNicheValue(job),
      ...(withInsights ? insightCells(cellsForStore(enrichmentMap, store)) : []),
    ];
  });
}

// The 9 AI insight cells of one lead, in ENRICHMENT_COLUMNS order. Not
// enriched -> 9 empty cells so every row keeps the same width.
function insightCells(cells) {
  return ENRICHMENT_COLUMNS.map((col) => (cells && cells[col.key] !== undefined ? cells[col.key] : ''));
}

/**
 * On-demand export — called when the user clicks "Export → Google sheet"
 * on a finished (or in-progress) job. Pushes the job's results in one
 * batch, filtered by mode, with its own header block so it's clearly
 * separated from any live rows already in the sheet.
 *
 * mode: "numbers" (default) -> only rows with a found phone number
 *       "all" -> every scraped row, including "Not found" phone/email
 *
 * targetSpreadsheetId: optional. When provided (e.g. a user pasted their
 * own sheet's URL/ID in the frontend), writes there instead of the default
 * .env-configured sheet. Falls back to config.googleSheetsId when omitted,
 * so the old "single shared sheet" behavior keeps working unchanged.
 */
export async function exportJobResults(job, mode = 'numbers', targetSpreadsheetId = null) {
  const spreadsheetId = targetSpreadsheetId || config.googleSheetsId;

  if (!isServiceAccountConfigured() || !spreadsheetId) {
    return { ok: false, reason: 'not_configured' };
  }

  const rowsToExport =
    mode === 'all'
      ? job.results
      : job.results.filter((store) => store.phoneNumber && store.phoneNumber !== 'Not found');

  if (!rowsToExport.length) {
    return { ok: false, reason: 'no_rows' };
  }

  const labelParts = buildSearchLabelParts(job);
  const queryLabel = labelParts.join(' / ') || 'Shopify Leads Search';
  const timestamp = formatSheetTimestamp();
  const modeLabel = mode === 'all' ? 'All Data' : 'Numbers Only';
  // A pasted external sheet (targetSpreadsheetId set) already belongs to
  // just this one user, so it keeps the plain default tab name; writes to
  // the shared default spreadsheet get that user's own named tab instead.
  const tabName = resolveTabName(job, !!targetSpreadsheetId);

  // Phase 8: add the AI insight columns when this job has enriched leads.
  const enrichmentMap = await getEnrichmentExportMap(job.id);
  const withInsights = mapHasData(enrichmentMap);
  const headerRow = withInsights ? ENRICHED_HEADER_ROW : HEADER_ROW;

  const dataRows = buildDataRows(job, rowsToExport, withInsights ? enrichmentMap : null);

  const userRow = buildUserLabelRow(job);
  const labelRows = [
    [], // blank spacer row
    ...(userRow ? [userRow] : []),
    [`Export (${modeLabel}): ${queryLabel} — ${timestamp}`],
    headerRow,
  ];

  const res = await appendRows([...labelRows, ...dataRows], spreadsheetId, tabName);

  if (!res) {
    return { ok: false, reason: 'write_failed' };
  }

  const startRow = parseStartRow(res?.data?.updates?.updatedRange);
  if (startRow) {
    const headerRowNumber = startRow + labelRows.length - 1;
    await highlightMarkerRows(spreadsheetId, tabName, startRow + 1, headerRowNumber - 1, headerRowNumber, dataRows.length, headerRow.length);
  }

  return { ok: true, rowCount: dataRows.length };
}

/**
 * Called automatically once a scrape job finishes (see
 * scrapeOrchestrator.js), with the FINAL deduped + authenticity-cleaned
 * result set. Only writes to the default .env-configured sheet (isEnabled())
 * — the per-user "paste your sheet link" flow is manual/on-demand via
 * exportJobResults() above (triggered from the Export button), not this
 * automatic hook, since a job has no user identity to look up a saved
 * sheet for.
 *
 * No-op if there are zero final results (nothing worth writing) or Sheets
 * isn't configured.
 */
export async function writeFinalResults(job) {
  if (!isEnabled()) return;
  if (!job.results?.length) return;

  const labelParts = buildSearchLabelParts(job);
  const queryLabel = labelParts.join(' / ') || 'Shopify Leads Search';
  const timestamp = formatSheetTimestamp();

  const dataRows = buildDataRows(job, job.results);

  // Only present for logged-in users (job.userEmail/userName set by
  // scrapeController.startScrape from the login token) — guest jobs keep
  // the original "Search: ... — completed ..." banner exactly as before.
  const userRow = buildUserLabelRow(job);
  const labelRows = [
    [], // blank spacer row between searches
    ...(userRow ? [userRow] : []),
    [`Search: ${queryLabel} — completed ${timestamp}`],
    HEADER_ROW,
  ];

  const tabName = resolveTabName(job);
  const res = await appendRows([...labelRows, ...dataRows], config.googleSheetsId, tabName);

  const startRow = parseStartRow(res?.data?.updates?.updatedRange);
  if (startRow) {
    const headerRowNumber = startRow + labelRows.length - 1;
    await highlightMarkerRows(config.googleSheetsId, tabName, startRow + 1, headerRowNumber - 1, headerRowNumber, dataRows.length);
  }
}

export default {
  writeSearchHeader,
  appendLead,
  exportJobResults,
  writeFinalResults,
  isEnabled,
  isServiceAccountConfigured,
  getServiceAccountEmail,
  extractSpreadsheetId,
  validateSheetAccess,
};