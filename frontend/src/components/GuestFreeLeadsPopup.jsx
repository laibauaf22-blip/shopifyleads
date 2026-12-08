import React, { useEffect, useState } from 'react';
import './guestPreview.css';

// Floating "Free leads" card for logged-out visitors on the Generate Leads
// page (/generate). Replaces the old inline "Try it free" banner under the
// form: it slides in at the bottom-right shortly after the page opens, can be
// dismissed, and then stays available as a small "Free leads" pill. Reuses the
// .gp-* styles from guestPreview.css (same look as the industry-page popup).
//   remaining / limit -> free leads left / total free leads
//   hidden            -> true while the sales form is open (so they never stack)
//   onContact         -> opens the "Contact sales team" form
//   onLogin           -> goes to the login page
const STORAGE_KEY = 'guestFreeLeadsPopupDismissed';
const AUTO_OPEN_MIN_WIDTH = 1480;

function readDismissed() {
  try { return sessionStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; }
}
function writeDismissed() {
  try { sessionStorage.setItem(STORAGE_KEY, '1'); } catch { /* storage blocked: ignore */ }
}

export default function GuestFreeLeadsPopup({ remaining, limit = 3, hidden = false, onContact, onLogin }) {
  const [open, setOpen] = useState(false);
  const left = remaining ?? limit;
  const used = left <= 0;

  useEffect(() => {
    if (readDismissed()) return undefined;
    // On narrower screens the card would sit on top of the form, so there it
    // only shows as the small pill; the visitor can open it from there.
    if (window.innerWidth < AUTO_OPEN_MIN_WIDTH) return undefined;
    const t = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (hidden) setOpen(false);
  }, [hidden]);

  if (hidden) return null;

  const close = () => { setOpen(false); writeDismissed(); };

  if (!open) {
    return (
      <button type="button" className="gp-pill" onClick={() => setOpen(true)} aria-label="Show free leads info">
        <span className="gp-pill-dot" aria-hidden="true" />
        Free leads
      </button>
    );
  }

  return (
    <aside className="gp-popup" role="dialog" aria-label="Free leads">
      <button type="button" className="gp-close" onClick={close} aria-label="Close">&times;</button>

      <div className="gp-head">
        <span className="gp-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
            <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
          </svg>
        </span>
        <div>
          <span className="gp-eyebrow">No signup needed</span>
          <h4>{used ? 'Free leads used' : 'Try it free'}</h4>
        </div>
      </div>

      <p className="gp-text">
        {used
          ? `You've used your ${limit} free leads. Contact our sales team for more.`
          : `${left} of ${limit} free leads available without an account.`}
      </p>
      <ul className="gp-list">
        <li>Verified Shopify store leads</li>
        <li>More leads &amp; full export</li>
        <li className="gp-list-note">Available on activated accounts</li>
      </ul>

      <div className="gp-actions">
        <button type="button" className="gp-btn gp-btn-primary" onClick={() => { close(); onContact?.(); }}>Contact sales team</button>
        <button type="button" className="gp-btn gp-btn-ghost" onClick={() => { close(); onLogin?.(); }}>Log in</button>
      </div>
    </aside>
  );
}