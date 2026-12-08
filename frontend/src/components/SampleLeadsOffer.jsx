import React, { useState } from 'react';
import { sendSalesInquiry } from '../api.js';
import './sample-offer.css';

// Edit these.
const REPLY_TIME = 'within 1 business day';
const DEMO_URL = ''; // paste your Calendly / Google booking link here
const REVIEWS = []; // real customer reviews only: { quote: '', name: '' }

export default function SampleLeadsOffer({ industry = '' }) {
  const [mode, setMode] = useState('sample');
  const [form, setForm] = useState({ email: '', leadsWanted: industry, city: '', website: '' });
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const demo = mode === 'demo';
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const choose = (next) => { setMode(next); setStatus('idle'); setError(''); };

  async function submit(e) {
    e.preventDefault();
    setStatus('sending'); setError('');
    try {
      await sendSalesInquiry({ ...form, reason: mode, pageUrl: window.location.href });
      setStatus('sent');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not send. Please try again.');
      setStatus('idle');
    }
  }

  const field = (key, label, type, placeholder) => (
    <label>{label}
      <input type={type} value={form[key]} onChange={set(key)} placeholder={placeholder} required maxLength={150} />
    </label>
  );

  return (
    <section id="free-sample" className="sample-offer">
      <div className="wrap">
      <div className="sample-panel sample-grid">
        <div className="sample-info">
          <h2>Get 20 free sample leads</h2>
          <p>Tell us your industry and city. We will email your sample {REPLY_TIME}.</p>
          <div className="sample-sheet">
            <div className="sample-file"><span>What each lead includes</span><em>Example</em></div>
            {['Bright Smile Dental', 'City Plumbing Co.', 'Green Leaf Cafe'].map((name) => (
              <div className="sample-lead" key={name}>
                <i aria-hidden="true">{name[0]}</i>
                <div><strong>{name}</strong><span>Website</span></div>
                <b>Phone</b><b>Email</b>
              </div>
            ))}
          </div>
          <small>Names are made up. Phone and email appear when publicly listed.</small>
          <div className="sample-plans">
            <div><h4>Free</h4><p>20 sample leads by email and a 3-lead preview on industry pages</p></div>
            <div><h4>Paid</h4><p>Full Excel export on activated accounts. Ask us for pricing</p></div>
          </div>
        </div>

        <div className="sample-card">
          {status === 'sent' ? (
            <p role="status"><strong>Request received.</strong> We will reply to {form.email} {REPLY_TIME}.</p>
          ) : (
            <form onSubmit={submit}>
              <h3>{demo ? 'Book a 15-min demo' : 'Your free sample'}</h3>
              {field('email', 'Email', 'email', 'you@company.com')}
              {!demo && field('leadsWanted', 'Industry', 'text', 'e.g. Dentists')}
              {!demo && field('city', 'City', 'text', 'e.g. Austin')}
              <input className="sample-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={set('website')} />
              {error && <p className="sample-error" role="alert">{error}</p>}
              <button type="submit" className="sample-primary" disabled={status === 'sending'}>
                {status === 'sending' ? 'Sending…' : demo ? 'Request demo' : 'Send my 20 leads'}
              </button>
            </form>
          )}
          {DEMO_URL && !demo ? (
            <a className="sample-secondary" href={DEMO_URL} target="_blank" rel="noopener noreferrer">Book a 15-min demo</a>
          ) : (
            <button type="button" className="sample-secondary" onClick={() => choose(demo ? 'sample' : 'demo')}>
              {demo ? 'Get free sample instead' : 'Book a 15-min demo'}
            </button>
          )}
        </div>

        {REVIEWS.map((r) => (
          <blockquote key={r.name}>{r.quote}<footer>{r.name}</footer></blockquote>
        ))}
      </div>
      </div>
    </section>
  );
}