import React, { useEffect } from 'react';

/**
 * Small round "?" button meant to sit right next to a page's <h2> heading
 * (see CustomQueryPage.jsx / LeadsPage.jsx). Purely a trigger — all it does
 * is call onClick, which the page uses to open its <HelpGuideModal below.
 */
export function HelpGuideTrigger({ onClick, label = 'How this works' }) {
  return (
    <button
      type="button"
      className="help-guide-trigger"
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <span aria-hidden="true">?</span>
    </button>
  );
}

/**
 * On-theme "how this works" popup — a numbered, plain-English walkthrough
 * of every field on the form so a confused first-time user has somewhere
 * to look instead of guessing. Reuses the same visual language/markup
 * pattern as ConfirmModal.jsx (.confirm-modal-*) so it looks native to the
 * app rather than a bolted-on tooltip library.
 *
 * Content is entirely provided by the caller (title/intro/steps) — this
 * component has no page-specific knowledge, so the same modal shell is
 * reused for both the Custom Query and Generate Leads guides with
 * different copy.
 */
export default function HelpGuideModal({ open, title, intro, steps = [], onClose }) {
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

  return (
    <div
      className="confirm-modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="confirm-modal help-guide-modal" role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className="help-guide-close" onClick={onClose} aria-label="Close">
          ×
        </button>

        <div className="confirm-modal-title help-guide-title">{title}</div>
        {intro && <div className="confirm-modal-message help-guide-intro">{intro}</div>}

        <ol className="help-guide-steps">
          {steps.map((step, i) => (
            <li key={i} className="help-guide-step">
              <span className="help-guide-step-num" aria-hidden="true">
                {i + 1}
              </span>
              <div className="help-guide-step-body">
                <div className="help-guide-step-label">{step.label}</div>
                <div className="help-guide-step-desc">{step.description}</div>
              </div>
            </li>
          ))}
        </ol>

        <div className="confirm-modal-actions help-guide-actions">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}