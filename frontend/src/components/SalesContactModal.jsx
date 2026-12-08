import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { sendSalesInquiry } from '../api';
import { CATALOG_COUNTRIES } from '../data/catalogCountries.js';
import './guestPreview.css';

// "Contact our sales team" popup, shown to a logged-out visitor on the industry
// pages (/dentist-leads etc.):
//   variant="feature" -> they clicked the locked ZIP code / City field
//   variant="limit"   -> they just saw their 3 free sample leads
// The form is emailed to the sales address by POST /api/contact/sales
// (backend/src/controllers/contactController.js).
// Small inline icons shown inside the form fields.
const ICONS = {
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3.5 7 8.5 6 8.5-6" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.7 3.9 5.7 3.9 9s-1.3 6.3-3.9 9c-2.6-2.7-3.9-5.7-3.9-9S9.4 5.7 12 3Z" /></>,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></>,
  note: <><path d="M5 4h14a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-5 4V5a1 1 0 0 1 1-1Z" /><path d="M8 9h8M8 13h5" /></>,
};
function Icon({ name }) {
  return (
    <span className="sales-control-icon" aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {ICONS[name]}
      </svg>
    </span>
  );
}

const COPY = {
  feature: (feature) => ({
    eyebrow: 'Activation required',
    title: `Activate ${feature || 'ZIP code & city'} search`,
    lead: `${feature === 'ZIP code' ? 'ZIP code batch search' : feature === 'city' ? 'City-level search' : 'ZIP code and city search'} is available on activated accounts. Contact our sales team and we will activate your account.`,
  }),
  general: () => ({
    eyebrow: 'Contact sales',
    title: 'Talk to our sales team',
    lead: 'Tell us which industry, country and how many leads you need, and our sales team will get back to you with a complete lead list.',
  }),
  shopify: () => ({
    eyebrow: 'Free limit reached',
    title: 'Want more Shopify leads?',
    lead: "You've used your 3 free leads. Tell us what you need and our sales team will get you complete Shopify lead lists for your target country and niche.",
  }),
  limit: () => ({
    eyebrow: 'Free preview complete',
    title: 'Want the full lead list?',
    lead: 'These were sample leads with phone and email. Tell us what you need and our sales team will get you complete lead lists for your target country and niche.',
  }),
};

export default function SalesContactModal({ open, variant = 'limit', feature, defaultCountry = 'United States', defaultLeads = '', onClose }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', country: defaultCountry, leadsWanted: defaultLeads, notes: '', website: '' });
  const [status, setStatus] = useState('idle'); // idle | sending | sent
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // Re-seed the prefilled values each time the popup opens.
  useEffect(() => {
    if (!open) return;
    setStatus('idle');
    setError('');
    setForm((f) => ({ ...f, country: defaultCountry || f.country, leadsWanted: f.leadsWanted || defaultLeads }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const copy = (COPY[variant] || COPY.limit)(feature);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    setError('');
    if (form.name.trim().length < 2) return setError('Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) return setError('Please enter a valid email address.');
    if (!form.country) return setError('Please select your country.');
    if (form.phone.replace(/\D/g, '').length < 7) return setError('Please enter a valid phone / WhatsApp number.');
    if (form.leadsWanted.trim().length < 2) return setError('Please tell us which leads you need.');

    setStatus('sending');
    try {
      await sendSalesInquiry({
        ...form,
        reason: variant === 'feature' ? 'feature' : variant === 'shopify' ? 'shopify' : variant === 'general' ? 'general' : 'limit',
        pageUrl: window.location.href,
      });
      setStatus('sent');
    } catch (err) {
      setStatus('idle');
      setError(err?.response?.data?.error || 'Could not send your message. Please try again in a moment.');
    }
  };

  return (
    <div className="confirm-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="sales-modal" role="dialog" aria-modal="true" aria-label="Contact our sales team">
        <button type="button" className="sales-modal-close" onClick={onClose} aria-label="Close">&times;</button>

        {status === 'sent' ? (
          <div className="sales-success">
            <div className="sales-success-icon" aria-hidden="true">&#10003;</div>
            <h3>Thank you, {form.name.trim().split(' ')[0]}!</h3>
            <p>Your message has been sent. Our sales team will contact you at <strong style={{ color: '#fff' }}>{form.email.trim()}</strong> shortly.</p>
            <button type="button" className="sales-btn sales-btn-primary" onClick={onClose}>Close</button>
          </div>
        ) : (
          <form className="sales-form" onSubmit={submit} noValidate>
            <div className="sales-head-wrap">
              <span className="sales-modal-eyebrow">{copy.eyebrow}</span>
              <h3>{copy.title}</h3>
              <p className="sales-modal-lead">{copy.lead}</p>
            </div>

            <div className="sales-scroll">
              <div className="sales-row">
                <div className="sales-field">
                  <label htmlFor="sales-name">Your name</label>
                  <div className="sales-control">
                    <Icon name="user" />
                    <input id="sales-name" type="text" value={form.name} onChange={set('name')} placeholder="Full name" maxLength={100} autoComplete="name" />
                  </div>
                </div>
                <div className="sales-field">
                  <label htmlFor="sales-email">Email</label>
                  <div className="sales-control">
                    <Icon name="mail" />
                    <input id="sales-email" type="email" value={form.email} onChange={set('email')} placeholder="you@company.com" maxLength={150} autoComplete="email" />
                  </div>
                </div>
              </div>

              <div className="sales-row">
                <div className="sales-field">
                  <label htmlFor="sales-country">Country</label>
                  <div className="sales-control">
                    <Icon name="globe" />
                    <select id="sales-country" value={form.country} onChange={set('country')}>
                      {CATALOG_COUNTRIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="sales-field">
                  <label htmlFor="sales-phone">Phone / WhatsApp</label>
                  <div className="sales-control">
                    <Icon name="phone" />
                    <input id="sales-phone" type="tel" value={form.phone} onChange={set('phone')} placeholder="+1 555 000 0000" maxLength={40} required autoComplete="tel" />
                  </div>
                </div>
              </div>

              <div className="sales-field">
                <label htmlFor="sales-leads">Which leads do you need?</label>
                <div className="sales-control">
                  <Icon name="target" />
                  <input id="sales-leads" type="text" value={form.leadsWanted} onChange={set('leadsWanted')} placeholder="e.g. Dentists in Texas, 2000 leads" maxLength={200} />
                </div>
              </div>

              <div className="sales-field">
                <label htmlFor="sales-notes">What work do you need done? <em>(notes)</em></label>
                <div className="sales-control">
                  <Icon name="note" />
                  <textarea id="sales-notes" value={form.notes} onChange={set('notes')} placeholder="Tell us about your goal, timeline or anything else…" maxLength={2000} rows={3} />
                </div>
              </div>

              {/* Honeypot — hidden from people, bots fill it in. */}
              <div className="sales-hp" aria-hidden="true">
                <label htmlFor="sales-website">Website</label>
                <input id="sales-website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
              </div>

              {error && <div className="sales-error" role="alert">{error}</div>}
            </div>

            <div className="sales-actions">
              <button type="button" className="sales-btn sales-btn-ghost" onClick={onClose}>Not now</button>
              <button type="submit" className="sales-btn sales-btn-primary" disabled={status === 'sending'}>
                {status === 'sending' ? 'Sending…' : 'Contact sales team'}
              </button>
            </div>
            {variant === 'shopify' && (
              <div style={{ textAlign: 'center', fontSize: '0.85rem', padding: '0 0 14px', color: 'rgba(255,255,255,0.75)' }}>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  style={{ background: 'none', border: 0, padding: 0, color: '#93c5fd', cursor: 'pointer', textDecoration: 'underline', font: 'inherit' }}
                >
                  Log in
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}