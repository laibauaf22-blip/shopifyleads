// ENRICHMENT EXPORT (Phase 8)
//
// Gives the Excel export (exportService.js) and the Google Sheets export
// (sheetsService.js) the AI-enrichment columns for each lead:
//   Address | Owner / Founder | Owner profiles | Company Socials |
//   Employees | Drawbacks | Pitch Points | AI Confidence | AI Status
//
// Only data that passed the verifier (Phase 4) is in the database, so only
// verified / "likely" data can ever reach a file. A lead that was not
// enriched (not Mature, AI off, failed...) simply gets empty cells.
//
// Everything here is fail-safe: if the database read fails, the export
// still works and just has no insight columns.

import prisma from '../../prismaClient.js';
import logger from '../../utils/logger.js';
import { normalizeDomain } from '../dedupe.js';

// Spreadsheet cells are limited (Google Sheets: 50,000 characters). Long
// lists are cut well below that so a row stays readable.
const MAX_CELL = 1500;
const SEP = ' | ';

// Same keys/headers for Excel and Google Sheets, so both always match.
export const ENRICHMENT_COLUMNS = [
  { header: 'Address', key: 'address', width: 38 },
  { header: 'Owner / Founder', key: 'owner', width: 28 },
  { header: 'Owner Profiles', key: 'ownerProfiles', width: 42 },
  { header: 'Decision Makers (work email)', key: 'decisionMakers', width: 55 },
  { header: 'Company Socials', key: 'socials', width: 42 },
  { header: 'Employees', key: 'employees', width: 40 },
  { header: 'Tech Stack', key: 'techStack', width: 45 },
  { header: 'Hot Lead For', key: 'hotFor', width: 40 },
  { header: 'Products', key: 'products', width: 12 },
  { header: 'Avg Price / AOV Est.', key: 'pricing', width: 28 },
  { header: 'Top Categories', key: 'categories', width: 36 },
  { header: 'Best Sellers', key: 'bestSellers', width: 45 },
  { header: 'Monthly Visits (est.)', key: 'visits', width: 18 },
  { header: 'Est. Monthly Revenue', key: 'revenue', width: 28 },
  { header: 'Drawbacks', key: 'drawbacks', width: 50 },
  { header: 'Pitch Points', key: 'pitchPoints', width: 50 },
  { header: 'AI Confidence', key: 'confidence', width: 14 },
  { header: 'AI Status', key: 'aiStatus', width: 14 },
];

export const ENRICHMENT_HEADERS = ENRICHMENT_COLUMNS.map((c) => c.header);

// Statuses that carry real data worth exporting.
const HAS_DATA = new Set(['done', 'partial']);

const STATUS_LABEL = {
  done: 'Done',
  partial: 'Partial',
  pending: 'Pending',
  running: 'Running',
  failed: 'Failed',
  skipped: 'Skipped',
};

function clip(text) {
  const s = String(text || '').trim();
  return s.length > MAX_CELL ? `${s.slice(0, MAX_CELL - 1)}…` : s;
}

// "likely" items were kept by the verifier but are less certain — say so.
function tag(item) {
  return item?.label === 'likely' ? ' (likely)' : '';
}

function platformName(key) {
  const k = String(key || '').toLowerCase();
  if (k === 'linkedin') return 'LinkedIn';
  if (k === 'instagram') return 'Instagram';
  if (k === 'facebook') return 'Facebook';
  if (k === 'twitter' || k === 'x') return 'X';
  if (k === 'youtube') return 'YouTube';
  if (k === 'tiktok') return 'TikTok';
  if (k === 'pinterest') return 'Pinterest';
  return k ? k.charAt(0).toUpperCase() + k.slice(1) : 'Link';
}

function socialUrl(value) {
  if (!value) return '';
  return typeof value === 'string' ? value : value.url || '';
}

function formatOwner(owner) {
  if (!owner?.name) return '';
  return clip(`${owner.name}${owner.title ? ` (${owner.title})` : ''}${tag(owner)}`);
}

function formatOwnerProfiles(owner) {
  if (!owner) return '';
  const parts = [];
  for (const key of ['linkedin', 'instagram', 'facebook']) {
    const url = owner[key] || socialUrl(owner.profiles?.[key]);
    if (url) parts.push(`${platformName(key)}: ${url}`);
  }
  return clip(parts.join(SEP));
}

function formatSocials(socials) {
  if (!socials || typeof socials !== 'object') return '';
  const parts = [];
  for (const [key, value] of Object.entries(socials)) {
    const url = socialUrl(value);
    if (url) parts.push(`${platformName(key)}: ${url}`);
  }
  return clip(parts.join(SEP));
}

function formatEmployees(employees) {
  if (!Array.isArray(employees)) return '';
  const parts = employees
    .filter((e) => e?.name)
    .map((e) => {
      const base = `${e.name}${e.role ? ` (${e.role})` : ''}${tag(e)}`;
      const link = e.profileUrl || e.url;
      return link ? `${base} ${link}` : base;
    });
  return clip(parts.join(SEP));
}

function formatDrawbacks(drawbacks) {
  if (!Array.isArray(drawbacks)) return '';
  const parts = drawbacks
    .filter((d) => d?.issue)
    .map((d) => `${d.severity ? `[${String(d.severity).toUpperCase()}] ` : ''}${d.issue}${tag(d)}`);
  return clip(parts.join(SEP));
}

function formatPitchPoints(improvements) {
  if (!Array.isArray(improvements)) return '';
  const parts = improvements
    .filter((i) => i?.idea)
    .map((i) => `${i.idea}${i.why ? ` — ${i.why}` : ''}`);
  return clip(parts.join(SEP));
}

function formatOwnerEmail(owner) {
  return owner?.workEmail ? `${owner.workEmail} [${owner.workEmailStatus || 'unverified'}]` : '';
}

function formatDecisionMakers(contacts) {
  if (!contacts?.available || !Array.isArray(contacts.people)) return '';
  const parts = contacts.people
    .filter((p) => p?.email)
    .map((p) => {
      const who = [p.name, p.role ? `(${p.role})` : ''].filter(Boolean).join(' ');
      const link = p.linkedin ? ` ${p.linkedin}` : '';
      return `${who ? `${who} — ` : ''}${p.email} [${p.emailStatus || 'unverified'}]${link}`;
    });
  return clip(parts.join(SEP));
}

function formatTechStack(tech) {
  if (!tech?.available || !tech.byCategory) return '';
  const parts = Object.entries(tech.byCategory).map(([cat, names]) => `${cat}: ${names.join(', ')}`);
  return clip(parts.join(SEP));
}

function formatHotFor(tech) {
  if (!tech?.available || !Array.isArray(tech.hotFor)) return '';
  return clip(tech.hotFor.map((h) => `${h.agency} (${h.because})`).join(SEP));
}

function formatProducts(cat) {
  if (!cat?.available || !cat.totalProducts) return '';
  return `${cat.totalProducts}${cat.totalCapped ? '+' : ''}`;
}

function formatPricing(cat) {
  if (!cat?.available || cat.avgPrice == null) return '';
  const cur = cat.currency ? `${cat.currency} ` : '';
  const aov = cat.aovEstimate?.value != null ? ` | AOV est. ${cur}${cat.aovEstimate.value}` : '';
  return `Avg ${cur}${cat.avgPrice}${aov}`;
}

function formatCategories(cat) {
  if (!cat?.available || !Array.isArray(cat.topCategories)) return '';
  return clip(cat.topCategories.map((c) => `${c.name} (${c.products})`).join(SEP));
}

function formatBestSellers(cat) {
  if (!cat?.available || !Array.isArray(cat.bestSellers)) return '';
  const cur = cat.currency ? `${cat.currency} ` : '';
  return clip(cat.bestSellers.map((b) => `${b.title}${b.price != null ? ` (${cur}${b.price})` : ''}`).join(SEP));
}

function formatRevenue(traffic) {
  if (!traffic?.available || traffic.monthlyRevenueUsd == null) return '';
  const usd = `~$${Math.round(traffic.monthlyRevenueUsd).toLocaleString('en-US')}/mo`;
  return traffic.revenueBand ? `${usd} (${traffic.revenueBand})` : usd;
}

/** Turns one lead_enrichments row into the flat export cells. */
export function flattenEnrichment(row) {
  if (!row) return null;
  const hasData = HAS_DATA.has(row.status);
  return {
    address: hasData ? clip(row.address?.formatted || '') : '',
    owner: hasData ? [formatOwner(row.owner), formatOwnerEmail(row.owner)].filter(Boolean).join(SEP) : '',
    ownerProfiles: hasData ? formatOwnerProfiles(row.owner) : '',
    decisionMakers: hasData ? formatDecisionMakers(row.contacts) : '',
    socials: hasData ? formatSocials(row.companySocials) : '',
    employees: hasData ? formatEmployees(row.employees) : '',
    techStack: hasData ? formatTechStack(row.techStack) : '',
    hotFor: hasData ? formatHotFor(row.techStack) : '',
    products: hasData ? formatProducts(row.catalog) : '',
    pricing: hasData ? formatPricing(row.catalog) : '',
    categories: hasData ? formatCategories(row.catalog) : '',
    bestSellers: hasData ? formatBestSellers(row.catalog) : '',
    visits: hasData && row.traffic?.available && row.traffic.monthlyVisits != null ? row.traffic.monthlyVisits : '',
    revenue: hasData ? formatRevenue(row.traffic) : '',
    drawbacks: hasData ? formatDrawbacks(row.drawbacks) : '',
    pitchPoints: hasData ? formatPitchPoints(row.improvements) : '',
    confidence: hasData && typeof row.confidence === 'number' ? row.confidence : '',
    aiStatus: STATUS_LABEL[row.status] || row.status || '',
    hasData,
  };
}

/**
 * Loads the flat enrichment cells for every lead of a job.
 * @returns {Promise<Record<string, object>>} map: websiteDomain -> cells
 *          (empty object if nothing is enriched or the read fails)
 */
export async function getEnrichmentExportMap(jobId) {
  if (!jobId) return {};
  try {
    const rows = await prisma.leadEnrichment.findMany({
      where: { lead: { jobId } },
      select: {
        status: true,
        websiteDomain: true,
        address: true,
        companySocials: true,
        owner: true,
        employees: true,
        drawbacks: true,
        improvements: true,
        techStack: true,
        catalog: true,
        traffic: true,
        contacts: true,
        confidence: true,
        lead: { select: { websiteDomain: true } },
      },
    });
    const map = {};
    for (const row of rows) {
      const domain = row.lead?.websiteDomain || row.websiteDomain;
      if (domain) map[domain] = flattenEnrichment(row);
    }
    return map;
  } catch (err) {
    logger.warn(`[enrichment] Export data read failed for job ${jobId}: ${err.message}`);
    return {};
  }
}

/** True when at least one row of the export has real enrichment data. */
export function mapHasData(map) {
  return !!map && Object.values(map).some((cells) => cells?.hasData);
}

/** Finds a store's cells in the map (same domain rule as the rest of the app). */
export function cellsForStore(map, store) {
  if (!map) return null;
  return map[normalizeDomain(store?.websiteUrl || store?.website || '')] || null;
}

export default {
  ENRICHMENT_COLUMNS,
  ENRICHMENT_HEADERS,
  flattenEnrichment,
  getEnrichmentExportMap,
  mapHasData,
  cellsForStore,
};