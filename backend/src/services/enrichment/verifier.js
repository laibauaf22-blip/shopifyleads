// VERIFIER (Phase 4) — the authenticity gate.
//
// Takes the library data (Phase 2, siteSignals) and the Gemini data
// (Phase 3, geminiService) and decides what is true enough to show.
// Nothing reaches the UI/exports without passing through here.
//
// What it does:
//   1. Drops anything without a source URL.
//   2. Checks links: does the page open, is it the right domain, does the
//      page mention the company (name/domain) or the person?
//        - LinkedIn is never fetched (it blocks bots and forbids scraping).
//          LinkedIn links are judged by Google grounding + name/handle match.
//        - Instagram/Facebook often show a login wall. A login wall counts as
//          "could not check" (neutral), never as proof either way.
//   3. Cross-matches library vs Gemini (e.g. founder named on the store's own
//      about page AND found by Gemini = strong).
//   4. Gives every item a 0-100 confidence and an overall score.
//        >= 75  verified
//        >= 50  likely      (kept, shown with a "likely" label)
//        <  50  rejected    (removed, listed in sources.verification.rejected)
//
// verifyEnrichment() returns columns ready for saveEnrichmentResult().
// Nothing here throws.

import axios from 'axios';
import * as cheerio from 'cheerio';
import pLimit from 'p-limit';
import config, { randomUserAgent } from '../../config.js';
import logger from '../../utils/logger.js';
import { normalizeDomain } from '../dedupe.js';
import { classifySocialLink, toEnrichmentFields } from './siteSignals.js';
import { toGeminiEnrichmentFields } from './geminiService.js';

export const KEEP_AT = 50;
export const VERIFIED_AT = 75;

const MAX_FETCHES = 15; // link checks per lead (cost/time guard)
const FETCH_CONCURRENCY = 3;
const FETCH_TIMEOUT_MS = 8000;
const NO_FETCH_HOST = /(^|\.)linkedin\.com$/;
const LOGIN_WALL_URL = /\/(login|accounts\/login|checkpoint|authwall|signup|uas\/login)/i;
const DEAD_PAGE_TEXT =
  /(this content isn['’]t available|sorry, this page isn['’]t available|the link you followed may be broken|this account doesn['’]t exist|couldn['’]t find this account|page not found|404 not found)/i;
const ADDRESS_BASE = { schema: 90, microdata: 80, 'page-text': 65 };
const FOUNDER_HINT_BASE = { schema: 70, 'page-text': 60 };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));

export function labelFor(score) {
  if (score >= VERIFIED_AT) return 'verified';
  if (score >= KEEP_AT) return 'likely';
  return 'rejected';
}

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function urlKey(url) {
  try {
    const u = new URL(url);
    const host = u.hostname
      .toLowerCase()
      .replace(/^(www|m)\./, '')
      .replace(/^[a-z]{2}\.(linkedin\.com)$/, '$1');
    return host + u.pathname.replace(/\/+$/, '').toLowerCase();
  } catch {
    return '';
  }
}

const compact = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

function nameTokens(name) {
  const t = String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z\s'-]/g, ' ')
    .split(/\s+/)
    .filter((x) => x.length >= 2);
  return t.length >= 2 ? [t[0], t[t.length - 1]] : t;
}

function sameName(a, b) {
  const x = nameTokens(a);
  const y = nameTokens(b);
  return x.length === 2 && y.length === 2 && x[0] === y[0] && x[1] === y[1];
}

/** "janedoe", "jane.doe", "jane_doe_official" all match "Jane Doe". */
function handleMatchesPerson(handle, name) {
  const h = compact(handle);
  const t = nameTokens(name);
  return t.length === 2 && h.includes(t[0]) && h.includes(t[1]);
}

/** Words that identify the brand: domain, domain root, store name. */
function brandNeedles(lead, signals) {
  const domain = lead.websiteDomain || (signals?.ok && signals.domain) || normalizeDomain(lead.website || '');
  const root = domain ? domain.split('.')[0] : '';
  const name = lead.storeName || (signals?.ok && signals.orgName) || '';
  return {
    domain: domain || '',
    root: root.length >= 4 ? root : '',
    name: compact(name).length >= 4 ? compact(name) : '',
  };
}

function handleMatchesBrand(handle, brand) {
  const h = compact(handle);
  if (!h) return false;
  return (!!brand.root && (h.includes(compact(brand.root)) || compact(brand.root).includes(h))) || (!!brand.name && (h.includes(brand.name) || brand.name.includes(h)));
}

function pageMentionsBrand(page, brand) {
  if (!page?.text) return false;
  return (
    (!!brand.domain && (page.text.includes(brand.domain) || page.rawLower.includes(brand.domain))) ||
    (!!brand.name && page.compactText.includes(brand.name)) ||
    (!!brand.root && page.compactText.includes(compact(brand.root)) && brand.root.length >= 5)
  );
}

function pageMentionsPerson(page, name) {
  if (!page?.text) return false;
  const t = nameTokens(name);
  return t.length === 2 && page.text.includes(t[0]) && page.text.includes(t[1]);
}

const isGrounded = (sources) => (sources || []).some((s) => s.status === 'grounded');

// Big platforms host millions of pages, so "Google returned SOME linkedin.com
// page" says little about THIS profile. Exact URL match = full points,
// platform-domain-only match = half points.
const PLATFORM_HOST = /(^|\.)(linkedin|instagram|facebook|tiktok|twitter|x|youtube|pinterest)\.com$/;
function groundPoints(sources, full, ctx) {
  const grounded = (sources || []).filter((s) => s.status === 'grounded');
  if (!grounded.length) return { pts: 0, note: null };
  const exact = grounded.some((s) => ctx.groundedKeys.has(urlKey(s.url)));
  const onPlatform = grounded.every((s) => PLATFORM_HOST.test(hostOf(s.url)));
  if (exact || !onPlatform) return { pts: full, note: 'found via Google Search' };
  return { pts: Math.round(full / 2), note: 'same site seen in Google Search (not exact page)' };
}
const isSite = (sources) => (sources || []).some((s) => s.status === 'site');
const lastDigits = (p) => String(p || '').replace(/\D/g, '').slice(-9);

// ---------------------------------------------------------------------------
// Link checker (one per lead: shared cache + budget + concurrency)
// ---------------------------------------------------------------------------

async function fetchForCheck(url) {
  try {
    const res = await axios.get(url, {
      timeout: FETCH_TIMEOUT_MS,
      maxRedirects: 5,
      maxContentLength: config.maxHtmlResponseBytes,
      responseType: 'text',
      validateStatus: () => true,
      headers: {
        'User-Agent': randomUserAgent(),
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    const finalUrl = res.request?.res?.responseUrl || url;
    const status = res.status;
    const html = typeof res.data === 'string' ? res.data : '';
    const base = { url, finalUrl, status, fetched: true };

    if (status === 404 || status === 410) return { ...base, alive: false, reason: `HTTP ${status}` };
    if ([401, 403, 429, 999].includes(status) || LOGIN_WALL_URL.test(new URL(finalUrl).pathname)) {
      return { ...base, alive: null, reason: 'blocked / login wall' };
    }
    if (status >= 400) return { ...base, alive: null, reason: `HTTP ${status}` };

    const $ = cheerio.load(html);
    $('script,style,noscript,svg').remove();
    const meta = ['og:title', 'og:description', 'description', 'twitter:title']
      .map((n) => $(`meta[property="${n}"],meta[name="${n}"]`).attr('content') || '')
      .join(' ');
    const title = $('title').first().text();
    const text = `${title} ${meta} ${$('body').text()}`.replace(/\s+/g, ' ').toLowerCase().slice(0, 200000);
    if (DEAD_PAGE_TEXT.test(`${title} ${text.slice(0, 3000)}`)) return { ...base, alive: false, reason: 'page says not found' };
    return { ...base, alive: true, reason: 'ok', text, compactText: compact(text), rawLower: html.slice(0, 500000).toLowerCase() };
  } catch (err) {
    return { url, fetched: true, alive: null, reason: err.code || err.message || 'network error' };
  }
}

function createChecker(fetchImpl = fetchForCheck) {
  const cache = new Map();
  const limit = pLimit(FETCH_CONCURRENCY);
  let used = 0;
  const check = (url) => {
    if (!url) return Promise.resolve(null);
    const key = urlKey(url) || url;
    if (cache.has(key)) return cache.get(key);
    let p;
    if (NO_FETCH_HOST.test(hostOf(url))) {
      p = Promise.resolve({ url, fetched: false, alive: null, reason: 'not fetched (LinkedIn policy)' });
    } else if (used >= MAX_FETCHES) {
      p = Promise.resolve({ url, fetched: false, alive: null, reason: 'check budget used up' });
    } else {
      used += 1;
      p = limit(() => fetchImpl(url));
    }
    cache.set(key, p);
    return p;
  };
  const log = async () =>
    (await Promise.all([...cache.values()])).filter(Boolean).map((r) => ({
      url: r.url,
      status: r.status ?? null,
      alive: r.alive,
      reason: r.reason,
    }));
  return { check, log };
}

// ---------------------------------------------------------------------------
// Owner
// ---------------------------------------------------------------------------

async function scoreAiOwner(o, ctx) {
  let score = 0;
  const why = [];
  const g = groundPoints(o.sources, 35, ctx);
  if (g.pts) (score += g.pts), why.push(g.note);
  if (isSite(o.sources)) (score += 25), why.push("named on the store's own site");
  if (o.matchesSiteHint) (score += 30), why.push('matches founder hint from site (library)');

  // Open up to 2 non-store sources and look for the name + brand together.
  const external = o.sources.filter((s) => s.status !== 'site').slice(0, 2);
  const pages = await Promise.all(external.map((s) => ctx.check(s.url)));
  let mention = false;
  if (pages.some((p) => p?.alive && pageMentionsPerson(p, o.name) && pageMentionsBrand(p, ctx.brand))) {
    score += 30;
    mention = true;
    why.push('source page mentions person + brand');
  } else if (pages.some((p) => p?.alive && pageMentionsPerson(p, o.name))) {
    score += 10;
    mention = true;
    why.push('source page mentions person');
  }
  if (!isGrounded(o.sources) && !isSite(o.sources) && !mention && !o.matchesSiteHint) {
    score = Math.min(score, 20);
    why.push('no grounded source and page check failed');
  }
  return { score: clamp(score), why };
}

async function verifyOwnerProfiles(owner, aiOwner, ctx) {
  const out = {};
  const rejected = [];

  if (aiOwner) {
    for (const [platform, p] of Object.entries(aiOwner.profiles || {})) {
      let score = 0;
      const why = [];
      const c = classifySocialLink(p.url);
      if (!c || c.platform !== platform) continue;
      const nameMatch = handleMatchesPerson(c.handle, owner.name);
      const g = groundPoints(p.sources, 40, ctx);
      if (g.pts) (score += g.pts), why.push(g.note);
      if (nameMatch) (score += 35), why.push('handle matches owner name');

      if (platform === 'linkedin') {
        const linked = ctx.signals?.companySocials?.linkedinPerson;
        if (linked && urlKey(linked.url) === urlKey(c.url)) (score += 30), why.push('linked from the store');
      } else {
        const page = await ctx.check(c.url);
        if (page?.alive === false) {
          rejected.push({ item: `owner.${platform}`, value: c.url, reason: `link dead (${page.reason})` });
          continue;
        }
        if (page?.alive && pageMentionsPerson(page, owner.name)) (score += 25), why.push('profile page shows owner name');
        if (page?.alive && pageMentionsBrand(page, ctx.brand)) (score += 15), why.push('profile page mentions brand');
        if (page?.alive === null) why.push(`page not checkable (${page.reason})`);
      }
      score = clamp(score);
      if (score >= KEEP_AT) out[platform] = { url: c.url, confidence: score, label: labelFor(score), why };
      else rejected.push({ item: `owner.${platform}`, value: c.url, reason: `low confidence ${score}: ${why.join(', ') || 'no evidence'}` });
    }
  }

  // Personal LinkedIn linked from the store itself (Phase 2): adopt it if the
  // handle matches the owner's name.
  const linked = ctx.signals?.companySocials?.linkedinPerson;
  if (!out.linkedin && linked && handleMatchesPerson(linked.handle, owner.name)) {
    out.linkedin = { url: linked.url, confidence: 85, label: 'verified', why: ['linked from the store', 'handle matches owner name'] };
  }
  return { profiles: out, rejected };
}

async function verifyOwner(ctx) {
  const rejected = [];
  const candidates = [];
  const aiOwner = ctx.research?.ok ? ctx.research.data.owner : null;

  if (aiOwner) {
    const s = await scoreAiOwner(aiOwner, ctx);
    candidates.push({ kind: 'ai', name: aiOwner.name, title: aiOwner.title, sources: aiOwner.sources.map((x) => x.url), ...s });
  }
  // Founder hints read from the store's own pages (library). A site that names
  // its own founder is a strong source even without Gemini.
  for (const h of (ctx.signals?.ownerHints || []).slice(0, 3)) {
    if (aiOwner && sameName(h.name, aiOwner.name)) continue; // already counted as a cross-match
    let score = FOUNDER_HINT_BASE[h.via] ?? 55;
    const why = [`named on the store's own ${h.via === 'schema' ? 'structured data' : 'page'}`];
    if (aiOwner) (score -= 15), why.push(`Gemini found a different person (${aiOwner.name})`);
    candidates.push({ kind: 'site', name: h.name, title: h.title, sources: [h.source], score: clamp(score), why });
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  candidates.slice(best && best.score >= KEEP_AT ? 1 : 0).forEach((c) =>
    rejected.push({ item: 'owner', value: c.name, reason: `confidence ${c.score}: ${c.why.join(', ')}` })
  );
  if (!best || best.score < KEEP_AT) return { owner: null, ownerScore: null, rejected };

  const { profiles, rejected: profRejected } = await verifyOwnerProfiles(best, best.kind === 'ai' ? aiOwner : null, ctx);
  rejected.push(...profRejected);

  return {
    owner: {
      name: best.name,
      title: best.title || null,
      linkedin: profiles.linkedin?.url || null,
      instagram: profiles.instagram?.url || null,
      facebook: profiles.facebook?.url || null,
      profiles,
      sources: best.sources,
      confidence: best.score,
      label: labelFor(best.score),
      status: labelFor(best.score),
      why: best.why,
      origin: best.kind === 'ai' ? (aiOwner.matchesSiteHint ? 'site+ai' : 'ai-research') : 'site',
    },
    ownerScore: best.score,
    rejected,
  };
}

// ---------------------------------------------------------------------------
// Company socials
// ---------------------------------------------------------------------------

async function verifyCompanySocials(ctx) {
  const rejected = [];
  const out = {};
  const fromSite = Object.entries(ctx.signals?.companySocials || {}).filter(([k]) => k !== 'linkedinPerson');
  const fromAi = ctx.research?.ok ? Object.entries(ctx.research.data.companySocials || {}) : [];

  const jobs = [
    ...fromSite.map(([platform, s]) => ({ platform, s, origin: 'site' })),
    ...fromAi.map(([platform, s]) => ({ platform, s, origin: 'ai' })),
  ];

  await Promise.all(
    jobs.map(async ({ platform, s, origin }) => {
      const why = [];
      let score = 0;
      if (origin === 'site') {
        score = 70;
        why.push(s.via === 'schema' ? "listed in store's structured data" : 'linked from the store');
      } else {
        const g = groundPoints(s.sources, 35, ctx);
        if (g.pts) (score += g.pts), why.push(g.note);
        if (handleMatchesBrand(s.handle, ctx.brand)) (score += 30), why.push('handle matches brand');
      }

      let page = null;
      if (platform !== 'linkedin') {
        page = await ctx.check(s.url);
        if (page?.alive === false) {
          rejected.push({ item: `companySocials.${platform}`, value: s.url, reason: `link dead (${page.reason})` });
          return;
        }
        if (page?.alive) (score += origin === 'site' ? 15 : 10), why.push('page opens');
        if (page?.alive && pageMentionsBrand(page, ctx.brand)) (score += origin === 'site' ? 15 : 25), why.push('page mentions brand');
        if (page?.alive === null) why.push(`page not checkable (${page.reason})`);
      } else if (origin === 'site') {
        score += 10;
        why.push('LinkedIn not fetched (policy)');
      }
      score = clamp(score);
      if (score < KEEP_AT) {
        rejected.push({ item: `companySocials.${platform}`, value: s.url, reason: `low confidence ${score}: ${why.join(', ') || 'no evidence'}` });
        return;
      }
      if (out[platform] && out[platform].confidence >= score) return;
      out[platform] = {
        url: s.url,
        handle: s.handle || null,
        via: origin === 'site' ? s.via || 'link' : 'ai-search',
        source: origin === 'site' ? s.source || null : s.sources?.[0]?.url || null,
        verified: score >= VERIFIED_AT,
        confidence: score,
        label: labelFor(score),
        why,
      };
    })
  );
  return { companySocials: out, rejected };
}

// ---------------------------------------------------------------------------
// Employees
// ---------------------------------------------------------------------------

async function verifyEmployees(ctx) {
  const rejected = [];
  const list = ctx.research?.ok ? ctx.research.data.employees || [] : [];
  const results = await Promise.all(
    list.map(async (e) => {
      let score = 0;
      const why = [];
      const g = groundPoints(e.sources, 40, ctx);
      if (g.pts) (score += g.pts), why.push(g.note);
      if (isSite(e.sources)) (score += 40), why.push("listed on the store's own site");
      const pc = e.profileUrl ? classifySocialLink(e.profileUrl) : null;
      if (pc?.platform === 'linkedin' && pc.kind === 'person' && handleMatchesPerson(pc.handle, e.name)) {
        score += 15;
        why.push('LinkedIn handle matches name');
      }
      const ext = e.sources.find((s) => s.status !== 'site' && !NO_FETCH_HOST.test(hostOf(s.url)));
      let mention = false;
      if (ext) {
        const page = await ctx.check(ext.url);
        if (page?.alive && pageMentionsPerson(page, e.name) && pageMentionsBrand(page, ctx.brand)) {
          score += 40;
          mention = true;
          why.push('source page mentions person + brand');
        } else if (page?.alive && pageMentionsPerson(page, e.name)) {
          score += 10;
          mention = true;
          why.push('source page mentions person');
        }
      }
      if (!isGrounded(e.sources) && !isSite(e.sources) && !mention) score = Math.min(score, 20);
      score = clamp(score);
      if (score < KEEP_AT) {
        rejected.push({ item: 'employee', value: e.name, reason: `low confidence ${score}: ${why.join(', ') || 'no evidence'}` });
        return null;
      }
      return {
        name: e.name,
        role: e.role,
        profileUrl: pc ? pc.url : e.profileUrl || null,
        sources: e.sources.map((s) => s.url),
        confidence: score,
        label: labelFor(score),
        why,
      };
    })
  );
  return { employees: results.filter(Boolean), rejected };
}

// ---------------------------------------------------------------------------
// Drawbacks + improvements
// ---------------------------------------------------------------------------

async function verifyDrawbacks(ctx) {
  const rejected = [];
  const base = ctx.research?.ok
    ? toGeminiEnrichmentFields(ctx.research, ctx.signals).drawbacks || []
    : (ctx.signals?.findings || []).map((f) => ({ ...f, origin: 'site-audit' }));

  const out = await Promise.all(
    base.map(async (d) => {
      if (d.origin === 'site-audit') {
        // Measured from the page HTML by code — a fact, not an opinion.
        return { ...d, confidence: 95, label: 'verified', why: ['measured from store HTML'] };
      }
      let score = 0;
      const why = [];
      const g = groundPoints(d.sources, 50, ctx);
      if (g.pts) (score += g.pts), why.push(g.note);
      const page = d.source ? await ctx.check(d.source) : null;
      if (page?.alive === false) {
        rejected.push({ item: 'drawback', value: d.issue, reason: `source dead (${page.reason})` });
        return null;
      }
      if (page?.alive && pageMentionsBrand(page, ctx.brand)) (score += 40), why.push('source page mentions brand');
      score = clamp(score);
      if (score < KEEP_AT) {
        rejected.push({ item: 'drawback', value: d.issue, reason: `low confidence ${score}: ${why.join(', ') || 'no evidence'}` });
        return null;
      }
      return {
        key: d.key,
        severity: d.severity,
        issue: d.issue,
        evidence: d.evidence,
        source: d.source,
        origin: d.origin,
        confidence: score,
        label: labelFor(score),
        why,
      };
    })
  );
  return { drawbacks: out.filter(Boolean), rejected };
}

function filterImprovements(improvements, drawbacks) {
  const rejected = [];
  const alive = new Set(drawbacks.flatMap((d) => [d.key, d.issue]).filter(Boolean));
  const kept = [];
  for (const i of improvements || []) {
    const fixes = (i.fixes || []).filter((f) => alive.has(f));
    // An idea that only fixed problems we just rejected is no longer grounded.
    if ((i.fixes || []).length && !fixes.length) {
      rejected.push({ item: 'improvement', value: i.idea, reason: 'the problems it fixed were rejected' });
      continue;
    }
    kept.push({ ...i, fixes });
  }
  return { improvements: kept, rejected };
}

// ---------------------------------------------------------------------------
// Address + contacts
// ---------------------------------------------------------------------------

function verifyAddress(signals) {
  const a = signals?.ok ? signals.address : null;
  if (!a) return null;
  let score = ADDRESS_BASE[a.via] ?? 60;
  const why = [`from store ${a.via}`];
  if (a.geo) (score += 10), why.push('found on OpenStreetMap');
  score = clamp(score);
  return { ...a, confidence: score, label: labelFor(score), why };
}

function checkContacts(lead, signals) {
  if (!signals?.ok) return { phoneOnSite: null, emailOnSite: null };
  const phone = lastDigits(lead.phone);
  const email = String(lead.email || '').trim().toLowerCase();
  return {
    phoneOnSite: phone.length >= 7 ? signals.contacts.phones.some((p) => lastDigits(p) === phone) : null,
    emailOnSite: email ? signals.contacts.emails.includes(email) : null,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Verifies Phase 2 + Phase 3 output for one lead.
 * @param {object} input
 * @param {{ storeName?, website?, websiteDomain?, phone?, email? }} input.lead
 * @param {object} input.signals   collectSiteSignals() result (may be { ok:false })
 * @param {object} [input.research] researchLead() result (may be missing/failed)
 * @param {Function} [input.fetchImpl] for tests only
 * @returns {Promise<{ status: 'done'|'partial'|'failed', confidence: number|null,
 *          fields: object, report: object }>}
 *   `fields` can be passed straight to saveEnrichmentResult(leadId, fields, status).
 */
export async function verifyEnrichment({ lead = {}, signals, research, fetchImpl } = {}) {
  const started = Date.now();
  const sig = signals?.ok ? signals : null;
  const res = research?.ok ? research : null;

  if (!sig && !res) {
    return {
      status: 'failed',
      confidence: null,
      fields: {},
      report: { error: signals?.error || research?.error || 'No data to verify' },
    };
  }

  const checker = createChecker(fetchImpl);
  const groundedKeys = new Set((res?.grounding?.pages || []).map((p) => p.url && urlKey(p.url)).filter(Boolean));
  const ctx = { lead, signals: sig, research: res, brand: brandNeedles(lead, sig), check: checker.check, groundedKeys };

  try {
    // Order = priority for the link-check budget.
    const ownerR = await verifyOwner(ctx);
    const socialsR = await verifyCompanySocials(ctx);
    const employeesR = await verifyEmployees(ctx);
    const drawbacksR = await verifyDrawbacks(ctx);
    const improvementsR = filterImprovements(res?.data?.improvements, drawbacksR.drawbacks);
    const address = verifyAddress(sig);
    const contacts = checkContacts(lead, sig);

    const rejected = [
      ...ownerR.rejected,
      ...socialsR.rejected,
      ...employeesR.rejected,
      ...drawbacksR.rejected,
      ...improvementsR.rejected,
      ...(res?.data?.dropped || []).map((d) => ({ item: 'gemini', value: d, reason: 'dropped in Phase 3 (no source / invalid)' })),
    ];

    // Overall score = average of the parts we have.
    const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    const parts = [
      address?.confidence,
      ownerR.ownerScore,
      avg(Object.values(socialsR.companySocials).map((s) => s.confidence)),
      avg(drawbacksR.drawbacks.map((d) => d.confidence)),
      avg(employeesR.employees.map((e) => e.confidence)),
    ].filter((x) => typeof x === 'number');
    let confidence = parts.length ? avg(parts) : null;
    if (confidence != null && contacts.phoneOnSite && contacts.emailOnSite) confidence += 3;
    confidence = confidence == null ? null : clamp(confidence);

    const status = sig && res && ownerR.owner ? 'done' : 'partial';

    const geminiSources = res ? toGeminiEnrichmentFields(res, sig).sources : null;
    const urls = new Set(sig?.sources || []);
    (geminiSources?.urls || []).forEach((u) => urls.add(u));

    const fields = {
      ...(sig ? { siteAudit: toEnrichmentFields(sig).siteAudit } : {}),
      address: address || null,
      companySocials: Object.keys(socialsR.companySocials).length ? socialsR.companySocials : null,
      owner: ownerR.owner,
      employees: res ? employeesR.employees : null,
      drawbacks: drawbacksR.drawbacks,
      improvements: res ? improvementsR.improvements : null,
      sources: {
        urls: [...urls],
        searchQueries: geminiSources?.searchQueries || [],
        searchPages: geminiSources?.searchPages || [],
        notFound: geminiSources?.notFound || [],
        verification: {
          checkedAt: new Date().toISOString(),
          checkedUrls: await checker.log(),
          rejected,
          contacts,
          aiUsed: !!res,
          aiError: research && !research.ok ? research.error || null : null,
        },
      },
      confidence,
      ...(res ? { aiModel: res.aiModel } : {}),
      ...(res?.tokensUsed != null ? { tokensUsed: res.tokensUsed } : {}),
    };

    return {
      status,
      confidence,
      fields,
      report: {
        ms: Date.now() - started,
        kept: {
          owner: !!ownerR.owner,
          companySocials: Object.keys(socialsR.companySocials).length,
          employees: employeesR.employees.length,
          drawbacks: drawbacksR.drawbacks.length,
          improvements: improvementsR.improvements.length,
        },
        rejected: rejected.length,
        contacts,
      },
    };
  } catch (err) {
    logger.warn(`[verifier] Failed for ${lead.websiteDomain || lead.website}: ${err.message}`);
    return { status: 'failed', confidence: null, fields: {}, report: { error: String(err.message || err).slice(0, 300) } };
  }
}