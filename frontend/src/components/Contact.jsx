import React, { useState } from 'react';

export default function Contact() {
  const [sent, setSent] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <section id="contact">
      <div className="wrap">
        <div className="section-head">
          <div className="eyebrow" style={{ justifyContent: 'center' }}>get in touch</div>
          <h2>Contact us</h2>
        </div>
        <div className="contact-grid">
          <form className="contact-form" onSubmit={handleSubmit}>
            <div className="field-light">
              <label htmlFor="c-name">Name</label>
              <input id="c-name" type="text" placeholder="Your name" required />
            </div>
            <div className="field-light">
              <label htmlFor="c-email">Email</label>
              <input id="c-email" type="email" placeholder="you@example.com" required />
            </div>
            <div className="field-light">
              <label htmlFor="c-message">Message</label>
              <textarea id="c-message" placeholder="How can we help?" required />
            </div>
            <button type="submit" className="btn btn-dark contact-submit-btn" disabled={sent}>
              <span>{sent ? 'Message sent' : 'Send message'}</span>
              {!sent && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M5 12h14" />
                  <path d="M13 6l6 6-6 6" />
                </svg>
              )}
            </button>
          </form>

          {/* Signature element: an organic "blob" panel (brand gradient
              shapes) with a soft asymmetric-radius card floating on top —
              same idea as the Wavni reference, rebuilt in this site's own
              violet/teal/blue palette instead of copying its blue tone. */}
          <div className="contact-info-wrap">
            <div className="contact-blob contact-blob-1" aria-hidden="true" />
            <div className="contact-blob contact-blob-2" aria-hidden="true" />

            <div className="contact-info-card">
              <div className="contact-info-brand">
                <img src="/logo.png" alt="Scrappx logo" className="logo-mark" width="26" height="20" loading="lazy" style={{ width: 'auto', height: 26, objectFit: 'contain' }} />
                <span>Scrappx</span>
              </div>

              <div className="line">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 6l9 7 9-7" />
                </svg>
                <a href="mailto:zeeshan@sanomads.us">zeeshan@sanomads.us</a>
              </div>
              <div className="line">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18M12 3c2.5 2.6 4 6 4 9s-1.5 6.4-4 9c-2.5-2.6-4-6-4-9s1.5-6.4 4-9z" />
                </svg>
                <a href="https://www.sanomads.com" target="_blank" rel="noopener noreferrer">www.sanomads.com</a>
              </div>

              <p className="by">A product by Sanomads.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}