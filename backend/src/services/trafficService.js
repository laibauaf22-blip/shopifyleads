import UAParser from 'ua-parser-js';
import geoip from 'geoip-country';
import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';

/**
 * Traffic tracking service. Used by controllers/trackController.js (writes)
 * and controllers/trafficAdminController.js (reads reuse parseSource etc. only
 * indirectly). Everything here is best-effort analytics: callers swallow errors.
 *
 * Privacy: the visitor's IP address is used ONLY to look up the country and is
 * never stored.
 */

const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor|uptime|curl|wget|python-requests|axios|node-fetch/i;

export function isValidId(v) {
  return typeof v === 'string' && ID_RE.test(v);
}

export function clip(v, max) {
  if (typeof v !== 'string') return null;
  const s = v.trim().slice(0, max);
  return s || null;
}

// ---- tiny in-memory rate limit (per visitor, per minute) -------------------
const hits = new Map();
const MAX_PER_MIN = 150;
export function allowVisitor(visitorId) {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (now - v.t > 60_000) hits.delete(k);
  }
  const cur = hits.get(visitorId);
  if (!cur || now - cur.t > 60_000) {
    hits.set(visitorId, { t: now, n: 1 });
    return true;
  }
  cur.n += 1;
  return cur.n <= MAX_PER_MIN;
}

// ---- client info -----------------------------------------------------------
export function getClientIp(req) {
  const cf = req.headers['cf-connecting-ip'];
  if (typeof cf === 'string' && cf) return cf.trim();
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff) return xff.split(',')[0].trim();
  return (req.socket && req.socket.remoteAddress) || '';
}

export function lookupCountry(ip) {
  try {
    if (!ip) return { country: null, countryName: null };
    const clean = ip.replace(/^::ffff:/i, '');
    const hit = geoip.lookup(clean);
    const code = hit && hit.country ? hit.country : null;
    if (!code) return { country: null, countryName: null };
    let name = code;
    try {
      name = new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code;
    } catch {
      /* keep code */
    }
    return { country: code, countryName: name };
  } catch {
    return { country: null, countryName: null };
  }
}

export function parseUserAgent(ua) {
  const raw = typeof ua === 'string' ? ua : '';
  const isBot = !raw || BOT_RE.test(raw);
  let device = 'desktop';
  let browser = null;
  let os = null;
  try {
    const r = new UAParser(raw).getResult();
    device = r.device && r.device.type ? r.device.type : 'desktop';
    browser = r.browser && r.browser.name ? r.browser.name : null;
    os = r.os && r.os.name ? r.os.name : null;
  } catch {
    /* defaults */
  }
  return { isBot, device, browser, os };
}

// ---- traffic source --------------------------------------------------------
const SEARCH_ENGINES = [
  ['google', /(^|\.)google\./],
  ['bing', /(^|\.)bing\.com$/],
  ['duckduckgo', /(^|\.)duckduckgo\.com$/],
  ['yahoo', /(^|\.)yahoo\./],
  ['yandex', /(^|\.)yandex\./],
  ['baidu', /(^|\.)baidu\.com$/],
  ['ecosia', /(^|\.)ecosia\.org$/],
  ['brave', /(^|\.)search\.brave\.com$/],
];
const SOCIALS = [
  ['facebook', /(^|\.)(facebook\.com|fb\.com|fb\.me)$/],
  ['instagram', /(^|\.)instagram\.com$/],
  ['twitter / x', /(^|\.)(twitter\.com|t\.co|x\.com)$/],
  ['linkedin', /(^|\.)(linkedin\.com|lnkd\.in)$/],
  ['youtube', /(^|\.)(youtube\.com|youtu\.be)$/],
  ['reddit', /(^|\.)reddit\.com$/],
  ['pinterest', /(^|\.)pinterest\.[a-z.]+$/],
  ['tiktok', /(^|\.)tiktok\.com$/],
  ['whatsapp', /(^|\.)(whatsapp\.com|wa\.me)$/],
  ['telegram', /(^|\.)(t\.me|telegram\.org)$/],
  ['quora', /(^|\.)quora\.com$/],
];

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function parseSource({ referrer, utmSource, utmMedium, utmCampaign, ownHost }) {
  const us = clip(utmSource, 60);
  if (us) {
    return {
      source: us.toLowerCase(),
      medium: (clip(utmMedium, 40) || 'campaign').toLowerCase(),
      campaign: clip(utmCampaign, 100),
      referrer: clip(referrer, 300),
    };
  }
  const ref = clip(referrer, 300);
  const host = ref ? hostOf(ref) : '';
  const own = (ownHost || '').toLowerCase().replace(/^www\./, '');
  if (!host || (own && host === own)) {
    return { source: 'direct', medium: 'none', campaign: null, referrer: null };
  }
  for (const [name, re] of SEARCH_ENGINES) {
    if (re.test(host)) return { source: name, medium: 'organic', campaign: null, referrer: ref };
  }
  for (const [name, re] of SOCIALS) {
    if (re.test(host)) return { source: name, medium: 'social', campaign: null, referrer: ref };
  }
  return { source: host, medium: 'referral', campaign: null, referrer: ref };
}

// ---- writes ----------------------------------------------------------------
async function backfillUser(visitorId, userId) {
  await prisma.visitorSession.updateMany({ where: { visitorId, userId: null }, data: { userId } });
}

export async function recordPageView(req, body) {
  const { visitorId, sessionId, pageViewId } = body;
  const ua = parseUserAgent(req.headers['user-agent']);
  if (ua.isBot) return;

  const path = (clip(body.path, 500) || '/').split('?')[0].split('#')[0] || '/';
  const userId = req.user && req.user.id ? req.user.id : null;

  // The page view itself (same table the existing dashboard "visits" chart reads).
  try {
    await prisma.pageView.create({
      data: { id: pageViewId, path, userId, sessionId },
    });
  } catch (err) {
    if (err && err.code === 'P2002') return; // duplicate beacon (e.g. React StrictMode in dev)
    throw err;
  }

  const ownHost = hostOf(req.headers.origin || '') || String(req.headers.host || '').split(':')[0];
  const src = parseSource({
    referrer: body.referrer,
    utmSource: body.utmSource,
    utmMedium: body.utmMedium,
    utmCampaign: body.utmCampaign,
    ownHost,
  });
  const geo = lookupCountry(getClientIp(req));

  await prisma.visitorSession.upsert({
    where: { id: sessionId },
    create: {
      id: sessionId,
      visitorId,
      userId,
      source: src.source,
      medium: src.medium,
      campaign: src.campaign,
      referrer: src.referrer,
      landingPath: path,
      country: geo.country,
      countryName: geo.countryName,
      device: ua.device,
      browser: ua.browser,
      os: ua.os,
      pageCount: 1,
    },
    update: {
      lastSeenAt: new Date(),
      pageCount: { increment: 1 },
      ...(userId ? { userId } : {}),
    },
  });

  if (userId) await backfillUser(visitorId, userId);
}

export async function recordLeave(req, body) {
  const { sessionId, pageViewId } = body;
  const sec = Math.max(0, Math.min(14400, Math.round(Number(body.durationSec) || 0)));
  const userId = req.user && req.user.id ? req.user.id : null;

  await prisma.$executeRaw`
    UPDATE page_views
    SET "durationSec" = GREATEST("durationSec", ${sec})
    WHERE id = ${pageViewId} AND "sessionId" = ${sessionId}
  `;
  await prisma.visitorSession.updateMany({
    where: { id: sessionId },
    data: { lastSeenAt: new Date(), ...(userId ? { userId } : {}) },
  });
}

const EVENT_TYPES = new Set(['click', 'search', 'export', 'login', 'signup', 'custom']);

export async function recordEvents(req, body) {
  const { visitorId, sessionId } = body;
  if (parseUserAgent(req.headers['user-agent']).isBot) return;
  const userId = req.user && req.user.id ? req.user.id : null;

  const rows = (Array.isArray(body.events) ? body.events : [])
    .slice(0, 20)
    .map((e) => ({
      sessionId,
      visitorId,
      userId,
      type: EVENT_TYPES.has(e && e.type) ? e.type : 'custom',
      label: clip(e && e.label, 120),
      path: clip(e && e.path, 500),
    }))
    .filter((r) => r.label);
  if (!rows.length) return;

  await prisma.trackedEvent.createMany({ data: rows });
  await prisma.visitorSession.updateMany({
    where: { id: sessionId },
    data: { lastSeenAt: new Date(), eventCount: { increment: rows.length }, ...(userId ? { userId } : {}) },
  });

  // Keep the table small: occasionally drop click events older than 90 days.
  if (Math.random() < 0.01) {
    prisma
      .$executeRaw`DELETE FROM tracked_events WHERE "createdAt" < NOW() - INTERVAL '90 days'`
      .catch((err) => logger.error('traffic prune error:', err));
  }
}