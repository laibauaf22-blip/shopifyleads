import { getToken } from './auth.js';
import { BASE_URL } from '../api.js';

// Browser-side traffic tracker (feeds the admin "Traffic" page, /admin/traffic).
// Works for guests AND logged-in users. Per visit it reports:
//   - where the visitor came from (document.referrer / ?utm_* params, first page only)
//   - every page they open, and how many seconds they actively spent on it
//     (tab visible AND the user touched mouse/keyboard/scroll in the last 2 min)
//   - which buttons / links they clicked
// The server adds country (from the IP, which is not stored), device and browser.
// Everything is fire-and-forget: analytics must never break the app.

const API = `${BASE_URL}/api/track`;
const VISITOR_KEY = 'vt_visitor';
const SESSION_KEY = 'vt_session';
const SESSION_TS_KEY = 'vt_session_ts';
const TAB_KEY = 'vt_tab';
const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 min of silence = new visit
const IDLE_MS = 2 * 60 * 1000;
const TICK_MS = 2000;
const MAX_CLICKS_PER_PAGE = 60;

const mem = {};
function read(area, key) {
  try {
    return window[area].getItem(key);
  } catch {
    return mem[key] ?? null;
  }
}
function write(area, key, val) {
  try {
    window[area].setItem(key, val);
  } catch {
    mem[key] = val;
  }
}

function uuid() {
  try {
    if (crypto?.randomUUID) return crypto.randomUUID();
  } catch {
    /* fall through */
  }
  return `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function getVisitorId() {
  let id = read('localStorage', VISITOR_KEY);
  if (!id) {
    id = uuid();
    write('localStorage', VISITOR_KEY, id);
  }
  return id;
}

// Returns the current visit id, starting a new visit after 30 min of silence.
function ensureSession(forceNew = false) {
  const now = Date.now();
  let id = read('localStorage', SESSION_KEY);
  const ts = Number(read('localStorage', SESSION_TS_KEY)) || 0;
  let isNew = false;
  if (forceNew || !id || now - ts > SESSION_TIMEOUT_MS) {
    id = uuid();
    isNew = true;
    write('localStorage', SESSION_KEY, id);
  }
  write('localStorage', SESSION_TS_KEY, String(now));
  return { id, isNew };
}

function touchSession() {
  write('localStorage', SESSION_TS_KEY, String(Date.now()));
}

function post(endpoint, body) {
  try {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    fetch(`${API}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      keepalive: true, // lets the request finish while the tab is closing
    }).catch(() => {});
  } catch {
    /* analytics must never break the app */
  }
}

let current = null; // { id, sessionId, path, activeMs, lastTick, sentSec, startedAt, clicks }
let lastInteraction = Date.now();
let queue = [];
let started = false;

function tick() {
  if (!current) return;
  const now = Date.now();
  const dt = Math.min(now - current.lastTick, 5000); // cap: laptop sleep etc.
  current.lastTick = now;
  if (!document.hidden && now - lastInteraction <= IDLE_MS) current.activeMs += dt;
}

// Sends the CUMULATIVE seconds on the page (server keeps the highest value),
// so a lost request never loses data.
function sendLeave() {
  if (!current) return;
  tick();
  const sec = Math.round(current.activeMs / 1000);
  if (sec === current.sentSec) return;
  current.sentSec = sec;
  post('/leave', { sessionId: current.sessionId, pageViewId: current.id, durationSec: sec });
  touchSession();
}

function flushEvents() {
  if (!queue.length || !current) return;
  post('/events', {
    visitorId: getVisitorId(),
    sessionId: current.sessionId,
    events: queue.splice(0, 20),
  });
  touchSession();
}

function queueEvent(type, label) {
  if (!current || !label || current.clicks >= MAX_CLICKS_PER_PAGE) return;
  current.clicks += 1;
  queue.push({ type, label, path: current.path });
  if (queue.length >= 10) flushEvents();
}

// Custom hook-in for any component: trackEvent('export', 'Exported to Excel')
export function trackEvent(type, label) {
  queueEvent(type || 'custom', label);
}

function externalReferrer() {
  try {
    const ref = document.referrer;
    if (!ref) return '';
    const host = new URL(ref).host.replace(/^www\./, '');
    return host === window.location.host.replace(/^www\./, '') ? '' : ref;
  } catch {
    return '';
  }
}

export function trackPageView(rawPath) {
  const path = String(rawPath || '/').split('?')[0].split('#')[0] || '/';

  // Admin screens are not visitor traffic.
  if (path.startsWith('/admin')) {
    flushEvents();
    sendLeave();
    current = null;
    return;
  }

  // React StrictMode (dev) runs effects twice — ignore an immediate duplicate.
  if (current && current.path === path && Date.now() - current.startedAt < 800) return;

  flushEvents();
  sendLeave();

  // First page of this browser tab: capture where the visitor came from.
  const firstOfTab = !read('sessionStorage', TAB_KEY);
  write('sessionStorage', TAB_KEY, '1');

  const params = new URLSearchParams(window.location.search);
  const utmSource = firstOfTab ? params.get('utm_source') : null;
  const referrer = firstOfTab ? externalReferrer() : '';
  // Arriving from another site / a campaign link starts a fresh visit even if an
  // older one is still "open" in another tab.
  const { id: sessionId, isNew } = ensureSession(firstOfTab && (!!utmSource || !!referrer));

  const body = {
    visitorId: getVisitorId(),
    sessionId,
    pageViewId: uuid(),
    path,
  };
  if (isNew && firstOfTab) {
    if (referrer) body.referrer = referrer;
    if (utmSource) {
      body.utmSource = utmSource;
      body.utmMedium = params.get('utm_medium') || undefined;
      body.utmCampaign = params.get('utm_campaign') || undefined;
    }
  }

  const now = Date.now();
  current = { id: body.pageViewId, sessionId, path, activeMs: 0, lastTick: now, sentSec: -1, startedAt: now, clicks: 0 };
  post('/pageview', body);
}

function onInteraction() {
  lastInteraction = Date.now();
}

function onClick(e) {
  onInteraction();
  const el = e.target && e.target.closest ? e.target.closest('button, a, [role="button"], [data-track]') : null;
  if (!el || el.closest('[data-track-ignore]')) return;
  let label = el.getAttribute('data-track') || el.getAttribute('aria-label') || el.innerText || el.textContent || '';
  label = label.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!label && el.tagName === 'A') {
    try {
      label = `link ${new URL(el.href).pathname}`;
    } catch {
      /* ignore */
    }
  }
  queueEvent('click', label);
}

function onVisibility() {
  tick();
  if (document.hidden) {
    flushEvents();
    sendLeave();
    return;
  }
  lastInteraction = Date.now();
  if (current) {
    current.lastTick = Date.now();
    // Came back after more than 30 min: count it as a new visit on the same page.
    const ts = Number(read('localStorage', SESSION_TS_KEY)) || 0;
    if (Date.now() - ts > SESSION_TIMEOUT_MS) {
      const p = current.path;
      current.startedAt = 0; // defeat the duplicate guard
      trackPageView(p);
    }
  }
}

function onPageHide() {
  flushEvents();
  sendLeave();
}

// Call once (App.jsx). Returns a cleanup function.
export function startTrafficTracking() {
  if (started) return () => {};
  started = true;

  const interactionEvents = ['mousemove', 'keydown', 'scroll', 'touchstart'];
  interactionEvents.forEach((ev) => window.addEventListener(ev, onInteraction, { passive: true, capture: true }));
  document.addEventListener('click', onClick, true);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);

  let n = 0;
  const timer = setInterval(() => {
    n += 1;
    tick();
    if (n % 5 === 0) flushEvents(); // every ~10 s
    if (n % 15 === 0) sendLeave(); // heartbeat every ~30 s
  }, TICK_MS);

  return () => {
    clearInterval(timer);
    interactionEvents.forEach((ev) => window.removeEventListener(ev, onInteraction, { capture: true }));
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    flushEvents();
    sendLeave();
    started = false;
  };
}

export default { startTrafficTracking, trackPageView, trackEvent };