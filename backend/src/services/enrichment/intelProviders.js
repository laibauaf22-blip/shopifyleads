// INTEL PROVIDERS (Phase 9) — optional paid APIs, all OFF unless a key is set.
//
//   Hunter.io    -> decision makers' names, roles, work emails (+ verification)
//   Store Leads  -> estimated monthly visits + estimated monthly revenue
//   SimilarWeb   -> monthly visits (no revenue)
//
// Every function NEVER throws: it returns
//   { ok: true, ...data }
//   { ok: false, reason: '<short human text>' }
// The reason is shown in the lead drawer so you know WHY a part is empty
// (e.g. "no API key set", "credits finished", "store not listed").
// Keys are read from config only and are never logged or sent to the browser.

import axios from 'axios';
import config from '../../config.js';
import logger from '../../utils/logger.js';

const TIMEOUT_MS = 15000;

function http(url, { params, headers } = {}) {
  return axios.get(url, {
    params,
    headers,
    timeout: TIMEOUT_MS,
    validateStatus: () => true,
  });
}

function statusReason(provider, status) {
  if (status === 401 || status === 403) return `${provider}: API key rejected or plan has no access`;
  if (status === 402) return `${provider}: credits finished`;
  if (status === 404) return `${provider}: this store is not listed`;
  if (status === 429) return `${provider}: rate limit / credits reached`;
  return `${provider}: request failed (${status})`;
}

const clean = (v) => String(v ?? '').trim();

// ---------------------------------------------------------------------------
// Hunter.io — decision makers
// ---------------------------------------------------------------------------

// Roles worth pitching: founder / owner / CEO / marketing / growth / ecommerce.
const DECISION_ROLE = /(founder|co-?founder|owner|\bceo\b|chief|president|managing director|\bcmo\b|\bcoo\b|head of|director|vp\b|vice president|marketing|growth|e-?commerce|brand)/i;
const TOP_ROLE = /(founder|owner|\bceo\b|chief executive|president|managing director)/i;
const MARKETING_ROLE = /(marketing|\bcmo\b|growth|brand|e-?commerce)/i;

function roleRank(position) {
  if (TOP_ROLE.test(position)) return 0;
  if (MARKETING_ROLE.test(position)) return 1;
  return 2;
}

function hunterLabel(status) {
  if (status === 'valid') return 'verified';
  if (status === 'accept_all') return 'likely';
  return 'unverified';
}

export function isHunterEnabled() {
  return !!config.hunterApiKey;
}

/**
 * Decision makers of a domain with their work emails.
 * @returns {Promise<{ok:true, provider:'hunter', people:object[], organization:string|null}|{ok:false, reason:string}>}
 */
export async function findDecisionMakers(domain) {
  if (!config.hunterApiKey) return { ok: false, reason: 'No Hunter API key set (HUNTER_API_KEY)' };
  if (!domain) return { ok: false, reason: 'No domain' };
  try {
    const res = await http('https://api.hunter.io/v2/domain-search', {
      params: { domain, limit: 10, api_key: config.hunterApiKey },
    });
    if (res.status !== 200) return { ok: false, reason: statusReason('Hunter', res.status) };

    const data = res.data?.data || {};
    const emails = Array.isArray(data.emails) ? data.emails : [];
    const people = emails
      .filter((e) => e?.value && e.type !== 'generic')
      .map((e) => {
        const name = clean([e.first_name, e.last_name].filter(Boolean).join(' '));
        const position = clean(e.position);
        const status = clean(e.verification?.status) || 'unverified';
        return {
          name: name || null,
          role: position || null,
          department: clean(e.department) || null,
          seniority: clean(e.seniority) || null,
          email: clean(e.value).toLowerCase(),
          emailStatus: status,
          confidence: typeof e.confidence === 'number' ? e.confidence : null,
          label: hunterLabel(status),
          linkedin: /^https?:\/\/([a-z]+\.)?linkedin\.com\//i.test(clean(e.linkedin)) ? clean(e.linkedin) : null,
          sources: (Array.isArray(e.sources) ? e.sources : [])
            .map((s) => clean(s?.uri))
            .filter((u) => /^https?:\/\//i.test(u))
            .slice(0, 3),
          provider: 'hunter',
        };
      })
      .filter((p) => !['invalid', 'disposable'].includes(p.emailStatus))
      .filter((p) => (p.role && DECISION_ROLE.test(p.role)) || ['executive', 'senior'].includes(p.seniority || ''))
      .sort((a, b) => roleRank(a.role || '') - roleRank(b.role || '') || (b.confidence || 0) - (a.confidence || 0))
      .slice(0, 5);

    return { ok: true, provider: 'hunter', people, organization: clean(data.organization) || null };
  } catch (err) {
    logger.warn(`[intel] Hunter failed for ${domain}: ${err.message}`);
    return { ok: false, reason: `Hunter: ${String(err.message).slice(0, 120)}` };
  }
}

// ---------------------------------------------------------------------------
// Traffic & revenue
// ---------------------------------------------------------------------------

export function revenueBand(monthlyUsd) {
  if (typeof monthlyUsd !== 'number' || !Number.isFinite(monthlyUsd) || monthlyUsd < 0) return null;
  if (monthlyUsd < 5000) return 'Under $5K / month';
  if (monthlyUsd < 25000) return '$5K – $25K / month';
  if (monthlyUsd < 100000) return '$25K – $100K / month';
  if (monthlyUsd < 500000) return '$100K – $500K / month';
  return '$500K+ / month';
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

async function storeLeadsTraffic(domain) {
  const res = await http(`https://storeleads.app/json/api/v1/all/domain/${encodeURIComponent(domain)}`, {
    headers: { Authorization: `Bearer ${config.storeLeadsApiKey}`, Accept: 'application/json' },
  });
  if (res.status !== 200) return { ok: false, reason: statusReason('Store Leads', res.status) };

  const d = res.data?.domain || res.data || {};
  const visits = num(d.estimated_visits) ?? num(d.estimated_monthly_visits) ?? num(d.estimated_page_views);
  let sales = num(d.estimated_sales) ?? num(d.estimated_sales_monthly);
  if (sales != null && config.storeLeadsSalesInCents) sales = Math.round(sales / 100);
  if (visits == null && sales == null) return { ok: false, reason: 'Store Leads: no traffic/revenue estimate for this store' };

  return {
    ok: true,
    provider: 'storeleads',
    monthlyVisits: visits,
    monthlyRevenueUsd: sales,
    revenueBand: revenueBand(sales),
    rank: num(d.rank),
    visitsMetric: num(d.estimated_visits) != null || num(d.estimated_monthly_visits) != null ? 'visits' : 'page views',
  };
}

function monthString(offsetMonths) {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - offsetMonths);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

async function similarWebTraffic(domain) {
  const res = await http(`https://api.similarweb.com/v1/website/${encodeURIComponent(domain)}/total-traffic-and-engagement/visits`, {
    params: {
      api_key: config.similarWebApiKey,
      start_date: monthString(3),
      end_date: monthString(1),
      country: 'world',
      granularity: 'monthly',
      main_domain_only: 'false',
      format: 'json',
    },
  });
  if (res.status !== 200) return { ok: false, reason: statusReason('SimilarWeb', res.status) };
  const rows = Array.isArray(res.data?.visits) ? res.data.visits : [];
  const last = rows[rows.length - 1];
  const visits = num(last?.visits);
  if (visits == null) return { ok: false, reason: 'SimilarWeb: no traffic data for this site (too small?)' };
  return {
    ok: true,
    provider: 'similarweb',
    monthlyVisits: Math.round(visits),
    monthlyRevenueUsd: null,
    revenueBand: null,
    month: clean(last?.date).slice(0, 7) || null,
  };
}

export function isTrafficEnabled() {
  return !!(config.storeLeadsApiKey || config.similarWebApiKey);
}

/** Store Leads first (has revenue), SimilarWeb as fallback (visits only). */
export async function findTraffic(domain) {
  if (!domain) return { ok: false, reason: 'No domain' };
  if (!isTrafficEnabled()) {
    return { ok: false, reason: 'No traffic API key set (STORELEADS_API_KEY or SIMILARWEB_API_KEY)' };
  }
  const reasons = [];
  for (const [enabled, fn] of [
    [!!config.storeLeadsApiKey, storeLeadsTraffic],
    [!!config.similarWebApiKey, similarWebTraffic],
  ]) {
    if (!enabled) continue;
    try {
      const r = await fn(domain);
      if (r.ok) return r;
      reasons.push(r.reason);
    } catch (err) {
      logger.warn(`[intel] Traffic lookup failed for ${domain}: ${err.message}`);
      reasons.push(String(err.message).slice(0, 120));
    }
  }
  return { ok: false, reason: reasons.join('; ') || 'No traffic data' };
}

export default { findDecisionMakers, findTraffic, revenueBand, isHunterEnabled, isTrafficEnabled };