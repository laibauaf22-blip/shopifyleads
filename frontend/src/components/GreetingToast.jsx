import React, { useEffect, useState } from 'react';
import { useAuthUser } from '../utils/auth.js';
import './greetingToast.css';

// Friendly greeting shown as a small chat bubble (bottom-left, with a short
// "typing..." animation first) on the Generate Leads page and on every
// industry page (/dentist-leads etc.) each time the page is opened. A
// different message is picked every time (never the same one twice in a row),
// it uses the visitor's local time ("Good morning") and their first name when
// logged in, and it disappears by itself after a few seconds.
//   kind      -> 'generate' (Shopify tool) | 'industry'
//   industry  -> industry.singular, e.g. 'dentist' (industry pages only)
//   pageKey   -> changes when the visitor moves to another page that reuses this
//                component (e.g. from /dentist-leads to /plumber-leads)
const LAST_KEY = 'greetingToastLast';
const SHOW_DELAY_MS = 900;
const TYPING_MS = 1100;
const VISIBLE_MS = 8000;

const GENERAL = [
  ({ g, n }) => `${g}${n}! Ready to find some great leads today?`,
  ({ g, n }) => `${g}${n}! Your next customer is just a search away.`,
  ({ n }) => `Welcome${n}! Pick a country, hit search and watch the leads roll in.`,
  ({ g, n }) => `${g}${n}! Let's turn a few clicks into a brand-new lead list.`,
  ({ n }) => `Hey${n}, great to see you! Fresh leads are waiting for you.`,
  ({ g, n }) => `${g}${n}! Let's find someone who needs exactly what you sell.`,
];

const GENERATE = [
  ({ g, n }) => `${g}${n}! Ready to discover some Shopify stores?`,
  ({ n }) => `Welcome${n}! Let's find Shopify stores that need your service.`,
  ({ g, n }) => `${g}${n}! Your next Shopify client could be one search away.`,
  ({ n }) => `Hey${n}! Enter a country code and let's pull in fresh store leads.`,
];

const INDUSTRY = [
  ({ g, n, ind }) => `${g}${n}! Looking for ${ind} leads? You're in the right place.`,
  ({ n, ind }) => `Welcome${n}! Let's find ${ind} businesses that are ready to hear from you.`,
  ({ g, n, ind }) => `${g}${n}! Fresh ${ind} leads are just one search away.`,
  ({ n, ind }) => `Hey${n}! Great ${ind} leads start with a single search.`,
];

function timeGreeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  if (h >= 17 && h < 22) return 'Good evening';
  return 'Hello';
}

function readLast() {
  try { return localStorage.getItem(LAST_KEY); } catch { return null; }
}
function writeLast(v) {
  try { localStorage.setItem(LAST_KEY, v); } catch { /* storage blocked: ignore */ }
}

// Picks a random message that is different from the one shown last time.
function pickMessage(kind, industry, firstName) {
  const pool = [...GENERAL, ...(kind === 'industry' ? INDUSTRY : GENERATE)];
  const last = readLast();
  const lastIdx = last === null ? -1 : parseInt(last, 10);
  let idx = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && idx === lastIdx) idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
  writeLast(String(idx));
  return pool[idx]({
    g: timeGreeting(),
    n: firstName ? `, ${firstName}` : '',
    ind: industry || 'business',
  });
}

export default function GreetingToast({ kind = 'generate', industry = '', pageKey = '' }) {
  const user = useAuthUser();
  const firstName = (user?.name || '').trim().split(/\s+/)[0] || '';
  // phase: 'idle' (nothing shown) -> 'typing' (three dots) -> 'message'
  const [phase, setPhase] = useState('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    setPhase('idle');
    setMessage('');
    const t1 = setTimeout(() => setPhase('typing'), SHOW_DELAY_MS);
    const t2 = setTimeout(() => {
      setMessage(pickMessage(kind, industry, firstName));
      setPhase('message');
    }, SHOW_DELAY_MS + TYPING_MS);
    const t3 = setTimeout(() => setPhase('idle'), SHOW_DELAY_MS + TYPING_MS + VISIBLE_MS);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
    // Only re-greet when the page changes, not when the user logs in/out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey]);

  if (phase === 'idle') return null;

  return (
    <div className="greeting-bubble" role="status" aria-live="polite">
      <span className="greeting-bubble-avatar" aria-hidden="true">&#128075;</span>
      <div className="greeting-bubble-body">
        {phase === 'typing' ? (
          <span className="greeting-bubble-dots" aria-label="Typing">
            <i /><i /><i />
          </span>
        ) : (
          <>
            <p className="greeting-bubble-text">{message}</p>
            <button type="button" className="greeting-bubble-close" onClick={() => setPhase('idle')} aria-label="Dismiss greeting">&times;</button>
          </>
        )}
      </div>
    </div>
  );
}