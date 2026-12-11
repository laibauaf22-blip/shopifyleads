// GEMINI RESEARCH (Phase 3)
//
// Asks Gemini (with Google Search grounding) for the things libraries can't
// find on the store's own pages:
//   - owner / founder name + title
//   - owner's PUBLIC professional profiles (LinkedIn, Instagram, Facebook)
//   - company socials that the store forgot to link (only missing ones)
//   - public employees (name + role)
//   - pain points (from the Phase 2 audit evidence + public web info)
//   - improvement ideas tied to those pain points
//
// Authenticity rules (enforced in code, not just in the prompt):
//   1. Gemini gets the Phase 2 audit as input, so drawbacks are based on
//      real evidence instead of guesses.
//   2. Every fact must carry a source URL. Anything without one is dropped.
//   3. Social URLs are checked with the same classifier as Phase 2
//      (right domain, real profile path, not a share/login link).
//   4. Each source is tagged:
//        'grounded'  -> Google Search really returned that page/domain
//        'site'      -> it is the store's own page (read in Phase 2)
//        'ungrounded'-> Gemini cited it but search didn't return it
//      Phase 4 (verifier.js) opens the links and decides final confidence.
//   5. No personal phone numbers, emails or home addresses are ever asked
//      for or kept — business/professional info only.
//
// Nothing here throws. researchLead() always returns { ok, ... }.

import axios from 'axios';
import config from '../../config.js';
import logger from '../../utils/logger.js';
import { sleep } from '../../utils/retry.js';
import { normalizeDomain } from '../dedupe.js';
import { getGeminiClient, getGeminiModel, describeAiError } from '../ai/aiClient.js';
import { classifySocialLink } from './siteSignals.js';

const MAX_EMPLOYEES = 10;
const MAX_PAIN_POINTS = 8;
const MAX_IMPROVEMENTS = 8;
const MAX_GROUNDING_TO_RESOLVE = 12;
const OWNER_SOCIAL_KEYS = ['linkedin', 'instagram', 'facebook'];
const COMPANY_SOCIAL_KEYS = ['linkedin', 'instagram', 'facebook', 'tiktok', 'x', 'youtube', 'pinterest'];
const UNKNOWN_VALUES = /^(unknown|n\/?a|none|null|not found|not available|-|)$/i;
// Path words that are never a real profile handle on any platform.
const NOT_A_HANDLE = new Set(['share', 'sharer', 'login', 'signup', 'home', 'search', 'explore', 'intent', 'about', 'help', 'settings']);

// ---------------------------------------------------------------------------
// Response schema (Gemini structured output)
// Unknown values are "" (empty string) instead of null — simpler for the
// model and avoids schema features some models don't accept.
// ---------------------------------------------------------------------------

const sourceList = { type: 'array', items: { type: 'string' }, description: 'Exact URLs that state this fact.' };
const profileField = {
  type: 'object',
  properties: { url: { type: 'string' }, sources: sourceList },
  required: ['url', 'sources'],
};

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    owner: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        title: { type: 'string' },
        sources: sourceList,
        linkedin: profileField,
        instagram: profileField,
        facebook: profileField,
      },
      required: ['name', 'title', 'sources', 'linkedin', 'instagram', 'facebook'],
    },
    companySocials: {
      type: 'array',
      description: 'Only official company profiles that are NOT already in KNOWN_COMPANY_SOCIALS.',
      items: {
        type: 'object',
        properties: {
          platform: { type: 'string', enum: COMPANY_SOCIAL_KEYS },
          url: { type: 'string' },
          sources: sourceList,
        },
        required: ['platform', 'url', 'sources'],
      },
    },
    employees: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          role: { type: 'string' },
          profileUrl: { type: 'string' },
          sources: sourceList,
        },
        required: ['name', 'role', 'profileUrl', 'sources'],
      },
    },
    painPoints: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          issue: { type: 'string' },
          evidence: { type: 'string' },
          basedOn: { type: 'string', enum: ['site-audit', 'web'] },
          auditKey: { type: 'string', description: 'The audit finding key when basedOn is site-audit, else "".' },
          sources: sourceList,
        },
        required: ['issue', 'evidence', 'basedOn', 'auditKey', 'sources'],
      },
    },
    improvements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          idea: { type: 'string' },
          why: { type: 'string' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] },
          fixes: { type: 'array', items: { type: 'string' }, description: 'auditKey values or pain point issues it fixes.' },
        },
        required: ['idea', 'why', 'priority', 'fixes'],
      },
    },
    notFound: { type: 'array', items: { type: 'string' }, description: 'Things searched for but not found.' },
  },
  required: ['owner', 'companySocials', 'employees', 'painPoints', 'improvements', 'notFound'],
};

const SYSTEM_INSTRUCTION = `You are a B2B lead researcher for an agency that sells marketing and store-improvement services to small online stores.

STRICT RULES:
- Use Google Search. Only report facts that a search result page actually states.
- Every fact needs at least one exact source URL (the page that states it). If you cannot find a source, use "" for the value and an empty sources list. Never guess, never invent names, never build URLs from a name.
- Owner/founder: only a person a public source links to THIS store/brand (match by brand name or domain). If two different people are possible, return "".
- Profiles: only public professional/business profiles of that same person. Never return personal phone numbers, personal emails or home addresses.
- Employees: only people a public page says work at THIS company, with their role. Small stores often have none public — then return an empty list.
- companySocials: only official accounts of this store that are missing from KNOWN_COMPANY_SOCIALS.
- Pain points: start from SITE_AUDIT_FINDINGS (these are verified facts — set basedOn "site-audit", auditKey to the finding key, sources to the store URL). Add "web" pain points only from real public sources (e.g. review sites complaining about shipping), each with its source URL.
- Improvements: concrete, sellable fixes for the pain points, most valuable first.
- Write in short plain English. Output JSON only.`;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function str(v, max = 300) {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim();
  return UNKNOWN_VALUES.test(s) ? '' : s.slice(0, max);
}

function toUrl(v) {
  const s = str(v, 2000);
  if (!s) return null;
  try {
    const u = new URL(s);
    return /^https?:$/.test(u.protocol) ? u.toString() : null;
  } catch {
    return null;
  }
}

// Comparable form: host without www/country prefix + path, no query/hash.
function urlKey(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^[a-z]{2}\.(linkedin\.com)$/, '$1');
    return host + u.pathname.replace(/\/+$/, '').toLowerCase();
  } catch {
    return '';
  }
}

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function cleanSources(list) {
  const out = [];
  for (const s of Array.isArray(list) ? list : []) {
    const u = toUrl(s);
    if (u && !out.includes(u) && !/vertexaisearch\.cloud\.google\.com/.test(u)) out.push(u);
  }
  return out.slice(0, 5);
}

function sameName(a, b) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean);
  const x = norm(a);
  const y = norm(b);
  if (!x.length || !y.length) return false;
  return x[0] === y[0] && x[x.length - 1] === y[y.length - 1];
}

function isRetryable(err) {
  const status = err?.status ?? err?.code;
  if (status === 429 || (typeof status === 'number' && status >= 500)) return true;
  return /fetch failed|ENOTFOUND|ECONNRESET|ETIMEDOUT|socket hang up/i.test(String(err?.message || ''));
}

// When structured output + search can't be combined on a model, the API
// answers 400 about the response format. We then retry without the schema.
function isSchemaUnsupported(err) {
  const status = err?.status ?? err?.code;
  return status === 400 && /response_?mime_?type|response_?(json_)?schema|json mode|controlled generation|tool use with/i.test(String(err?.message || ''));
}

function parseJsonText(text) {
  if (!text) return null;
  const cleaned = String(text).replace(/```(?:json)?/gi, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const a = cleaned.indexOf('{');
    const b = cleaned.lastIndexOf('}');
    if (a >= 0 && b > a) {
      try {
        return JSON.parse(cleaned.slice(a, b + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

function buildPrompt(lead, signals) {
  const domain = lead.websiteDomain || normalizeDomain(lead.website || signals?.websiteUrl || '');
  const ok = !!signals?.ok;
  const knownSocials = ok
    ? Object.entries(signals.companySocials || {})
        .filter(([k]) => k !== 'linkedinPerson')
        .map(([k, s]) => `${k}: ${s.url}`)
    : [];
  const findings = ok ? signals.findings.map((f) => `- [${f.key}] (${f.severity}) ${f.issue} — evidence: ${f.evidence}`) : [];
  const hints = ok ? signals.ownerHints.map((h) => `- ${h.name} (${h.title}) — from ${h.source}`) : [];
  const a = ok ? signals.audit : null;
  const tech = a
    ? Object.entries(a.techGroups || {})
        .map(([g, list]) => `${g}: ${list.length ? list.join(', ') : 'none'}`)
        .join('; ')
    : 'unknown';

  return `Research this online store.

STORE
- Name: ${lead.storeName || signals?.orgName || 'unknown'}
- Website: ${signals?.websiteUrl || lead.website || 'unknown'}
- Domain: ${domain || 'unknown'}
- Business address (from the site): ${signals?.address?.formatted || 'unknown'}

KNOWN_COMPANY_SOCIALS (already found, do not repeat):
${knownSocials.length ? knownSocials.map((s) => `- ${s}`).join('\n') : '- none'}

OWNER_HINTS_FROM_SITE (unverified, confirm or reject with search):
${hints.length ? hints.join('\n') : '- none'}

SITE_AUDIT (homepage, checked by code)
- Title: ${a?.title || 'unknown'}
- Shopify theme: ${a?.shopifyTheme || 'unknown'}
- Apps/tools found: ${tech}

SITE_AUDIT_FINDINGS (verified facts, use their keys):
${findings.length ? findings.join('\n') : '- none (audit unavailable)'}

TASKS
1. Find the owner/founder of this exact brand and their public LinkedIn / Instagram / Facebook profiles.
2. Find official company social profiles missing from KNOWN_COMPANY_SOCIALS.
3. Find publicly listed employees (name + role), max ${MAX_EMPLOYEES}. Look first for the CEO, the Marketing / Growth / E-commerce head and other decision makers.
4. List the top pain points (max ${MAX_PAIN_POINTS}).
5. Suggest improvements we could sell them (max ${MAX_IMPROVEMENTS}).
6. In notFound, list what you searched for but could not find.

Return JSON with keys: owner, companySocials, employees, painPoints, improvements, notFound.
Use "" for unknown text and [] for unknown lists. Every non-empty fact needs sources.`;
}

// ---------------------------------------------------------------------------
// Grounding: which pages did Google Search really return?
// Gemini API gives redirect links (vertexaisearch...). We resolve them to
// the real URL with one request each (no body download, 5 s timeout).
// ---------------------------------------------------------------------------

async function resolveRedirect(uri) {
  if (!/vertexaisearch\.cloud\.google\.com/.test(uri)) return uri;
  try {
    const res = await axios.get(uri, {
      maxRedirects: 0,
      timeout: 5000,
      validateStatus: () => true,
      responseType: 'stream',
    });
    res.data?.destroy?.();
    return toUrl(res.headers?.location) || null;
  } catch {
    return null;
  }
}

async function readGrounding(response) {
  const meta = response?.candidates?.[0]?.groundingMetadata || {};
  const chunks = (meta.groundingChunks || []).map((c) => c.web).filter(Boolean).slice(0, MAX_GROUNDING_TO_RESOLVE);
  const resolved = await Promise.all(chunks.map((w) => (w.uri ? resolveRedirect(w.uri) : null)));
  const pages = chunks.map((w, i) => ({
    title: str(w.title, 200),
    url: resolved[i],
    // For web results the chunk title is usually the site's domain.
    domain: resolved[i] ? hostOf(resolved[i]) : str(w.title, 200).toLowerCase().replace(/^www\./, ''),
  }));
  return {
    pages,
    queries: (meta.webSearchQueries || []).slice(0, 10),
    urlKeys: new Set(pages.map((p) => p.url && urlKey(p.url)).filter(Boolean)),
    domains: new Set(pages.map((p) => p.domain).filter(Boolean)),
  };
}

// ---------------------------------------------------------------------------
// Gemini call (timeout + retries + schema fallback)
// ---------------------------------------------------------------------------

async function callGemini(ai, model, prompt) {
  const retries = config.enrichmentMaxRetries;
  let useSchema = true;
  let lastErr;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.enrichmentTimeoutMs);
    try {
      const cfg = {
        systemInstruction: SYSTEM_INSTRUCTION,
        tools: [{ googleSearch: {} }],
        abortSignal: controller.signal,
      };
      if (useSchema) {
        cfg.responseMimeType = 'application/json';
        cfg.responseJsonSchema = RESPONSE_SCHEMA;
      }
      const response = await ai.models.generateContent({ model, contents: prompt, config: cfg });
      return { response, usedSchema: useSchema };
    } catch (err) {
      lastErr = controller.signal.aborted ? new Error(`Gemini timed out after ${config.enrichmentTimeoutMs} ms`) : err;
      if (useSchema && isSchemaUnsupported(err)) {
        logger.warn('[gemini] Model rejected JSON schema with search — retrying in plain-JSON mode.');
        useSchema = false;
        attempt -= 1; // this switch doesn't count as a retry
        continue;
      }
      if (attempt < retries && (controller.signal.aborted || isRetryable(err))) {
        const wait = 2000 * 2 ** attempt + Math.floor(Math.random() * 500);
        logger.warn(`[gemini] Attempt ${attempt + 1} failed (${describeAiError(lastErr)}). Retrying in ${wait} ms.`);
        await sleep(wait);
        continue;
      }
      break;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

// ---------------------------------------------------------------------------
// Cleaning + source checks (code-level authenticity)
// ---------------------------------------------------------------------------

function makeSourceTagger(grounding, signals, storeDomain) {
  const siteKeys = new Set((signals?.ok ? signals.sources : []).map(urlKey).filter(Boolean));
  return (url) => {
    const key = urlKey(url);
    const host = hostOf(url);
    if (grounding.urlKeys.has(key)) return 'grounded';
    if (storeDomain && (host === storeDomain || host.endsWith(`.${storeDomain}`))) return 'site';
    if (siteKeys.has(key)) return 'site';
    if (grounding.domains.has(host)) return 'grounded';
    return 'ungrounded';
  };
}

function withSourceStatus(urls, tag) {
  const sources = urls.map((url) => ({ url, status: tag(url) }));
  const best = sources.some((s) => s.status === 'grounded' || s.status === 'site') ? 'checked' : 'unchecked';
  return { sources, sourceCheck: best };
}

/** Validates a social URL for a platform. A profile URL is also its own source. */
function cleanProfile(raw, platform, { personOnly = false } = {}) {
  const url = toUrl(raw?.url);
  if (!url) return null;
  const c = classifySocialLink(url);
  if (!c || c.platform !== platform) return null;
  if (NOT_A_HANDLE.has(String(c.handle).toLowerCase().replace(/^@/, ''))) return null;
  if (personOnly && platform === 'linkedin' && c.kind !== 'person') return null;
  if (!personOnly && platform === 'linkedin' && c.kind === 'person') return null;
  const sources = cleanSources([...(raw?.sources || []), c.url]);
  return { url: c.url, handle: c.handle, sources };
}

function cleanResult(raw, { lead, signals, grounding }) {
  const storeDomain = lead.websiteDomain || (signals?.ok ? signals.domain : '') || normalizeDomain(lead.website || '');
  const tag = makeSourceTagger(grounding, signals, storeDomain);
  const dropped = [];

  // --- owner ---
  let owner = null;
  const o = raw?.owner || {};
  const ownerName = str(o.name, 120);
  const ownerSources = cleanSources(o.sources);
  if (ownerName && ownerSources.length) {
    const profiles = {};
    for (const key of OWNER_SOCIAL_KEYS) {
      const p = cleanProfile(o[key], key, { personOnly: true });
      if (p) profiles[key] = { url: p.url, ...withSourceStatus(p.sources, tag) };
      else if (str(o[key]?.url)) dropped.push(`owner.${key}: invalid or not a personal profile (${str(o[key].url, 120)})`);
    }
    const hints = signals?.ok ? signals.ownerHints : [];
    owner = {
      name: ownerName,
      title: str(o.title, 80) || null,
      linkedin: profiles.linkedin?.url || null,
      instagram: profiles.instagram?.url || null,
      facebook: profiles.facebook?.url || null,
      profiles,
      ...withSourceStatus(ownerSources, tag),
      matchesSiteHint: hints.some((h) => sameName(h.name, ownerName)),
      origin: 'ai-research',
    };
  } else if (ownerName) {
    dropped.push(`owner "${ownerName}": no source URL`);
  }

  // --- company socials (only ones Phase 2 did not find) ---
  const known = signals?.ok ? signals.companySocials || {} : {};
  const companySocials = {};
  for (const s of Array.isArray(raw?.companySocials) ? raw.companySocials : []) {
    const platform = str(s.platform, 20).toLowerCase();
    if (!COMPANY_SOCIAL_KEYS.includes(platform) || known[platform] || companySocials[platform]) continue;
    const p = cleanProfile(s, platform);
    if (!p) {
      if (str(s.url)) dropped.push(`companySocials.${platform}: invalid URL (${str(s.url, 120)})`);
      continue;
    }
    companySocials[platform] = {
      url: p.url,
      handle: p.handle,
      via: 'ai-search',
      verified: false,
      ...withSourceStatus(p.sources, tag),
    };
  }

  // --- employees ---
  const employees = [];
  const seen = new Set();
  for (const e of Array.isArray(raw?.employees) ? raw.employees : []) {
    const name = str(e.name, 120);
    const role = str(e.role, 80);
    const sources = cleanSources(e.sources);
    const profileUrl = toUrl(e.profileUrl);
    if (profileUrl && !sources.includes(profileUrl)) sources.push(profileUrl);
    if (!name || !sources.length) {
      if (name) dropped.push(`employee "${name}": no source URL`);
      continue;
    }
    if (owner && sameName(owner.name, name)) continue; // owner is listed separately
    const k = name.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    employees.push({ name, role: role || null, profileUrl, ...withSourceStatus(sources, tag), origin: 'ai-research' });
    if (employees.length >= MAX_EMPLOYEES) break;
  }

  // --- pain points ---
  const findingKeys = new Set(signals?.ok ? signals.findings.map((f) => f.key) : []);
  const storeUrl = signals?.ok ? signals.websiteUrl : toUrl(lead.website);
  const painPoints = [];
  for (const p of Array.isArray(raw?.painPoints) ? raw.painPoints : []) {
    const issue = str(p.issue, 200);
    if (!issue) continue;
    const basedOn = p.basedOn === 'site-audit' ? 'site-audit' : 'web';
    const auditKey = str(p.auditKey, 60);
    let sources = cleanSources(p.sources);
    if (basedOn === 'site-audit') {
      // Must point at a real Phase 2 finding, otherwise it's a guess.
      if (!findingKeys.has(auditKey)) {
        dropped.push(`painPoint "${issue}": audit key "${auditKey}" does not exist`);
        continue;
      }
      if (storeUrl && !sources.length) sources = [storeUrl];
    } else if (!sources.length) {
      dropped.push(`painPoint "${issue}": no source URL`);
      continue;
    }
    painPoints.push({
      key: basedOn === 'site-audit' ? auditKey : null,
      issue,
      evidence: str(p.evidence, 300) || null,
      basedOn,
      ...withSourceStatus(sources, tag),
      origin: 'ai-research',
    });
    if (painPoints.length >= MAX_PAIN_POINTS) break;
  }

  // --- improvements (advice, so no source needed — but must fix something real) ---
  const painLabels = new Set([...findingKeys, ...painPoints.map((p) => p.issue)]);
  const improvements = [];
  for (const i of Array.isArray(raw?.improvements) ? raw.improvements : []) {
    const idea = str(i.idea, 200);
    if (!idea) continue;
    const fixes = (Array.isArray(i.fixes) ? i.fixes : []).map((f) => str(f, 200)).filter((f) => painLabels.has(f));
    improvements.push({
      idea,
      why: str(i.why, 300) || null,
      priority: ['high', 'medium', 'low'].includes(i.priority) ? i.priority : 'medium',
      fixes,
      origin: 'ai-research',
    });
    if (improvements.length >= MAX_IMPROVEMENTS) break;
  }

  const notFound = (Array.isArray(raw?.notFound) ? raw.notFound : []).map((s) => str(s, 120)).filter(Boolean).slice(0, 10);

  return { owner, companySocials, employees, painPoints, improvements, notFound, dropped };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Researches one lead with Gemini + Google Search.
 * @param {{ lead: { storeName?, website?, websiteDomain? }, signals?: object }} input
 *        signals = result of collectSiteSignals() from Phase 2 (strongly recommended)
 * @returns {Promise<{ ok: boolean, skipped?: boolean, error?: string, data?: object,
 *          grounding?: object, aiModel?: string, tokensUsed?: number, ms?: number }>}
 */
export async function researchLead({ lead, signals } = {}) {
  const started = Date.now();
  if (!lead || !(lead.website || lead.websiteDomain)) {
    return { ok: false, error: 'Lead has no website' };
  }
  const ai = getGeminiClient();
  if (!ai) return { ok: false, skipped: true, error: 'AI enrichment is off' };

  const model = getGeminiModel();
  const prompt = buildPrompt(lead, signals);

  let response;
  let usedSchema;
  try {
    ({ response, usedSchema } = await callGemini(ai, model, prompt));
  } catch (err) {
    const reason = describeAiError(err);
    logger.warn(`[gemini] Research failed for ${lead.websiteDomain || lead.website}: ${reason}`);
    return { ok: false, error: reason, aiModel: model, ms: Date.now() - started };
  }

  const tokensUsed = response?.usageMetadata?.totalTokenCount ?? null;
  const raw = parseJsonText(response?.text);
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Gemini returned no valid JSON', aiModel: model, tokensUsed, ms: Date.now() - started };
  }

  const grounding = await readGrounding(response);
  const data = cleanResult(raw, { lead, signals, grounding });
  if (data.dropped.length) {
    logger.debug(`[gemini] Dropped ${data.dropped.length} unsourced/invalid item(s) for ${lead.websiteDomain || lead.website}`);
  }

  return {
    ok: true,
    data,
    grounding: {
      queries: grounding.queries,
      pages: grounding.pages,
      searchUsed: grounding.pages.length > 0,
    },
    usedSchema,
    aiModel: model,
    tokensUsed,
    ms: Date.now() - started,
  };
}

/**
 * Maps researchLead() output (+ Phase 2 signals) to LeadEnrichment columns
 * for saveEnrichmentResult(). Phase 2 facts are kept; Gemini only adds.
 *   - owner: Gemini owner if found, else the Phase 2 hint stays as is
 *   - companySocials: Phase 2 socials + missing ones from Gemini
 *   - drawbacks: Phase 2 findings + Gemini "web" pain points
 *   - improvements, employees: from Gemini
 * Phase 4 (verifier) later sets `confidence` and may remove items.
 */
export function toGeminiEnrichmentFields(research, signals) {
  if (!research?.ok) return {};
  const d = research.data;
  const fields = { aiModel: research.aiModel };
  if (research.tokensUsed != null) fields.tokensUsed = research.tokensUsed;

  if (d.owner) fields.owner = { ...d.owner, status: 'ai-unverified' };

  const phase2Socials = signals?.ok ? signals.companySocials || {} : {};
  if (Object.keys(d.companySocials).length) fields.companySocials = { ...phase2Socials, ...d.companySocials };

  fields.employees = d.employees; // [] = searched, none public

  const siteDrawbacks = signals?.ok ? signals.findings.map((f) => ({ ...f, origin: 'site-audit' })) : [];
  const webPains = d.painPoints
    .filter((p) => p.basedOn === 'web')
    .map((p) => ({
      key: null,
      severity: 'medium',
      issue: p.issue,
      evidence: p.evidence,
      source: p.sources[0]?.url || null,
      sources: p.sources,
      sourceCheck: p.sourceCheck,
      origin: 'ai-research',
    }));
  // Gemini's ranking of audit findings, so the UI can show the most important first.
  const rankedKeys = d.painPoints.filter((p) => p.key).map((p) => p.key);
  const ranked = [
    ...rankedKeys.map((k) => siteDrawbacks.find((f) => f.key === k)).filter(Boolean),
    ...siteDrawbacks.filter((f) => !rankedKeys.includes(f.key)),
  ];
  fields.drawbacks = [...ranked, ...webPains];

  fields.improvements = d.improvements;

  const allSources = new Set(signals?.ok ? signals.sources : []);
  const add = (list) => (list || []).forEach((s) => s?.url && allSources.add(s.url));
  if (d.owner) {
    add(d.owner.sources);
    Object.values(d.owner.profiles).forEach((p) => add(p.sources));
  }
  Object.values(d.companySocials).forEach((s) => add(s.sources));
  d.employees.forEach((e) => add(e.sources));
  webPains.forEach((p) => add(p.sources));
  fields.sources = {
    urls: [...allSources],
    searchQueries: research.grounding.queries,
    searchPages: research.grounding.pages,
    notFound: d.notFound,
    dropped: d.dropped,
  };
  return fields;
}