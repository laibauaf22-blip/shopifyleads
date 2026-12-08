import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

// Shown to a logged-out visitor the moment they try to generate leads —
// guests get NO free leads (see guestLimitService's GUEST_FREE_LEAD_LIMIT
// = 0), so this now opens immediately on click, before any request is
// even made (see LeadsPage.jsx/CustomQueryPage.jsx's handleStart). It's
// still wired up to a LOGIN_REQUIRED response from POST /scrape/start and
// to progress.requiresLogin as a defense-in-depth fallback, in case a
// request slips through client-side. Same visual language/markup pattern
// as ConfirmModal.jsx (see .confirm-modal-* in styles.css) so it looks
// native to the app instead of a bolted-on popup.
export default function LoginGateModal({ open, leadsUsed = 0, onClose, onCancelScrape }) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  // AuthPage.jsx always navigates to /generate right after a successful
  // login/signup (see handleSubmit there), so simply sending the guest to
  // /login is enough for them to land back on Generate Leads afterwards —
  // no extra "return to" state needs to be threaded through.
  const goToLogin = () => navigate('/login');
  const goToSignup = () => navigate('/login', { state: { mode: 'signup' } });

  return (
    <div
      className="confirm-modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="confirm-modal login-gate-modal" role="alertdialog" aria-modal="true" aria-label="Login required">
        <div className="confirm-modal-title">Login required</div>
        <div className="confirm-modal-message">
          {leadsUsed > 0
            ? `You've discovered ${leadsUsed} stores, that's the free limit for browsing without an account. Sign in or create a free account to keep generating leads.`
            : 'Leads are only available to logged-in users. Sign in or create a free account to start generating leads.'}
        </div>
        <div className="confirm-modal-actions login-gate-actions">
          <button type="button" className="btn btn-secondary" onClick={goToSignup}>
            Create free account
          </button>
          <button type="button" className="btn btn-primary" onClick={goToLogin}>
            Login / Sign in
          </button>
        </div>
        {/* For a guest who doesn't want to log in: actually stop the running
            job (see LeadsPage.jsx's onCancelScrape) instead of just hiding
            this modal. Merely closing it (overlay click / Escape / this
            button without onCancelScrape) leaves the job active on the
            backend, and since requiresLogin stays true on every 2s poll
            tick, the modal would just reappear right away — this is the
            button that actually ends that loop for someone who wants out. */}
        <button
          type="button"
          className="login-gate-cancel"
          onClick={onCancelScrape || onClose}
        >
          No thanks, stop scraping
        </button>
      </div>
    </div>
  );
}