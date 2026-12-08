import { getToken } from './auth.js';
import { BASE_URL } from '../api.js';

// Browser-side activity tracker (feeds the admin "User Activity" panel).
// Runs only while a user is logged in (see App.jsx). Measures, per tab:
//   active  = tab visible AND the user touched mouse/keyboard/scroll in the
//             last IDLE_MS
//   idle    = tab visible but no interaction for IDLE_MS or more
//   hidden  = user is on another tab / minimised window
// plus how many times they switched away. Totals are sent as CUMULATIVE
// numbers every BEAT_MS (the server keeps the highest value), so a lost
// heartbeat never loses data. Time is measured with timestamps, not by
// counting timer ticks, so browser timer throttling in background tabs
// doesn't skew the numbers.

const IDLE_MS = 2 * 60 * 1000; // no interaction for 2 min => idle
const BEAT_MS = 15 * 1000; // heartbeat interval
const TICK_MS = 1000;
const ROTATE_MS = 60 * 60 * 1000; // new session each hour (keeps daily totals accurate)
const HIDDEN_EVENT_DELAY_MS = 800; // lets a tab-close turn into 'closed' instead of 'tab_hidden'
const ENDPOINT = `${BASE_URL}/api/track/activity`;

function makeSessionId() {
  try {
    if (crypto?.randomUUID) return crypto.randomUUID();
  } catch {
    /* fall through */
  }
  return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function send(payload) {
  const token = getToken();
  if (!token) return;
  try {
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
      keepalive: true, // lets the request finish even while the tab is closing
    }).catch(() => {});
  } catch {
    // analytics must never break the app
  }
}

export function startActivityTracking() {
  let sessionId;
  let sessionStart;
  let activeMs;
  let idleMs;
  let hiddenMs;
  let tabSwitches;
  let lastTs;
  let lastState;
  let lastInteraction;
  let hiddenTimer = null;

  const stateAt = (now) => (document.hidden ? 'hidden' : now - lastInteraction > IDLE_MS ? 'idle' : 'active');

  function newSession() {
    const now = Date.now();
    sessionId = makeSessionId();
    sessionStart = now;
    activeMs = 0;
    idleMs = 0;
    hiddenMs = 0;
    tabSwitches = 0;
    lastTs = now;
    lastInteraction = now;
    lastState = stateAt(now);
  }

  // Adds the time since the last call to the right bucket.
  function account(now = Date.now()) {
    const dt = Math.max(0, now - lastTs);
    if (dt > 0) {
      if (lastState === 'hidden') {
        hiddenMs += dt;
      } else if (lastState === 'idle') {
        idleMs += dt;
      } else {
        // Was active at the start of this interval; may have turned idle part-way.
        const activeLeft = Math.max(0, Math.min(dt, lastInteraction + IDLE_MS - lastTs));
        activeMs += activeLeft;
        idleMs += dt - activeLeft;
      }
    }
    lastTs = now;
    lastState = stateAt(now);
  }

  const snapshot = (extra = {}) => ({
    sessionId,
    activeSec: Math.round(activeMs / 1000),
    idleSec: Math.round(idleMs / 1000),
    hiddenSec: Math.round(hiddenMs / 1000),
    tabSwitches,
    ...extra,
  });

  function beat() {
    const now = Date.now();
    account(now);
    if (now - sessionStart > ROTATE_MS) {
      send(snapshot({ final: true }));
      newSession();
    }
    send(snapshot());
  }

  function onInteraction() {
    const now = Date.now();
    // Coming back from idle: close out the idle stretch first.
    if (now - lastInteraction > IDLE_MS) account(now);
    lastInteraction = now;
    if (lastState === 'idle') lastState = 'active';
  }

  function onVisibility() {
    const now = Date.now();
    account(now);
    if (document.hidden) {
      // Delay the 'tab_hidden' event slightly: if the tab is actually
      // closing, pagehide fires right after and cancels it (so closing is
      // not miscounted as a tab switch).
      hiddenTimer = setTimeout(() => {
        hiddenTimer = null;
        tabSwitches += 1;
        send(snapshot({ event: 'tab_hidden' }));
      }, HIDDEN_EVENT_DELAY_MS);
    } else {
      if (hiddenTimer) {
        clearTimeout(hiddenTimer);
        hiddenTimer = null;
      }
      lastInteraction = now; // returning to the tab counts as interaction
      lastState = stateAt(now);
      send(snapshot({ event: 'tab_visible' }));
    }
  }

  function onPageHide() {
    if (hiddenTimer) {
      clearTimeout(hiddenTimer);
      hiddenTimer = null;
    }
    account(Date.now());
    send(snapshot({ event: 'closed', final: true }));
  }

  function onPageShow(e) {
    // Restored from the back/forward cache: that session was already closed.
    if (e.persisted) {
      newSession();
      send(snapshot());
    }
  }

  newSession();
  send(snapshot()); // register the session immediately

  const tick = setInterval(() => account(), TICK_MS);
  const beatTimer = setInterval(beat, BEAT_MS);
  const interactionEvents = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'wheel'];
  interactionEvents.forEach((ev) => window.addEventListener(ev, onInteraction, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);

  // Stop (logout / user change): flush and mark the session finished.
  return function stop() {
    clearInterval(tick);
    clearInterval(beatTimer);
    if (hiddenTimer) clearTimeout(hiddenTimer);
    interactionEvents.forEach((ev) => window.removeEventListener(ev, onInteraction, { capture: true }));
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('pageshow', onPageShow);
    account(Date.now());
    send(snapshot({ final: true }));
  };
}

export default startActivityTracking;