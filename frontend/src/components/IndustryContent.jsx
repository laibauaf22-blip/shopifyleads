import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Reveal from './Reveal.jsx';
import IndustryIcon from './IndustryIcon.jsx';
import { INDUSTRIES, INDUSTRY_BY_SLUG, getIndustryFaqs } from '../data/industries.js';
import { getIndustryGuide } from '../data/industryGuides.js';
import './industry.css';

function Chevron() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

const STEPS = [
  { title: 'Create a free account', desc: 'Sign up in seconds. An account is needed to run searches and export your leads.' },
  { title: 'Choose your location', desc: 'Pick a country, then add a town or up to 50 ZIP codes to run a batch search.' },
  { title: 'Scrape and export', desc: 'Watch leads appear live, preview them, then download the full list as Excel.' },
];

// Everything below the tool on /<slug>. Pure content: it never touches the
// scraping state, it only reads the industry object from data/industries.js.
export default function IndustryContent({ industry }) {
  const [openIndex, setOpenIndex] = useState(0);
  const faqs = getIndustryFaqs(industry);
  const guide = getIndustryGuide(industry);
  const related = (industry.related || []).map((s) => INDUSTRY_BY_SLUG[s]).filter(Boolean);

  const scrollToTool = () => {
    const el = document.getElementById('custom-query');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      {/* 1 — intro / what you get */}
      <section className="ind-section" aria-labelledby="ind-about-h">
        <div className="wrap">
          <nav className="ind-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>{industry.name} lead list</span>
          </nav>

          <div className="ind-two-col">
            <Reveal className="ind-prose">
              <div className="eyebrow">{industry.singular} lead generator</div>
              <h2 id="ind-about-h">Generate {industry.singular} leads on demand</h2>
              {industry.intro.map((p) => (
                <p key={p.slice(0, 24)}>{p}</p>
              ))}
            </Reveal>

            <Reveal delay={0.1} className="ind-card ind-card-accent">
              <h3>What you get in every export</h3>
              <ul className="ind-check-list">
                <li>Business name and website URL</li>
                <li>Phone number when publicly listed</li>
                <li>Email address when publicly listed</li>
                <li>Location-scoped results by country, town or ZIP</li>
                <li>One-click Excel download</li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 2 — who buys / what to sell */}
      <section className="ind-section ind-section-alt" aria-labelledby="ind-who-h">
        <div className="wrap">
          <Reveal className="section-head">
            <div className="eyebrow" style={{ justifyContent: 'center' }}>who it is for</div>
            <h2 id="ind-who-h">Who uses {industry.singular} leads?</h2>
            <p>The most common buyers of this list, and what they typically sell to the industry.</p>
          </Reveal>

          <div className="ind-two-col ind-two-col-even">
            <Reveal className="ind-card">
              <div className="ind-card-icon"><IndustryIcon name={industry.icon} /></div>
              <h3>Typical buyers</h3>
              <ul className="ind-bullet-list">
                {industry.buyers.map((b) => <li key={b}>{b}</li>)}
              </ul>
            </Reveal>
            <Reveal delay={0.1} className="ind-card">
              <div className="ind-card-icon ind-card-icon-pink">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12v8H4v-8M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7ZM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7Z" /></svg>
              </div>
              <h3>What you can offer</h3>
              <ul className="ind-bullet-list">
                {industry.offers.map((o) => <li key={o}>{o}</li>)}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 3 — how it works */}
      <section className="ind-section" aria-labelledby="ind-how-h">
        <div className="wrap">
          <Reveal className="section-head">
            <div className="eyebrow" style={{ justifyContent: 'center' }}>how it works</div>
            <h2 id="ind-how-h">From search to spreadsheet in 3 steps</h2>
          </Reveal>
          <ol className="ind-steps">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.08} className="ind-step">
                <span className="ind-step-num">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* 4 — market insight (unique SEO paragraph) */}
      <section className="ind-section ind-section-alt" aria-labelledby="ind-market-h">
        <div className="wrap ind-narrow">
          <Reveal>
            <div className="eyebrow">market insight</div>
            <h2 id="ind-market-h" className="ind-h2">Selling to {industry.name.toLowerCase()}: what to know</h2>
            <p className="ind-lead">{industry.about}</p>
            <button type="button" className="btn btn-primary" onClick={scrollToTool}>
              Start finding {industry.singular} leads
            </button>
          </Reveal>
        </div>
      </section>

      {/* 4b — long-form guide (unique per industry, from industryGuides.js) */}
      {guide && (
        <section className="ind-section" aria-labelledby="ind-guide-h">
          <div className="wrap ind-narrow">
            <Reveal>
              <div className="eyebrow">complete guide</div>
              <h2 id="ind-guide-h" className="ind-h2">{guide.heading}</h2>
              {guide.paras.map((p) => (
                <p key={p.slice(0, 28)} className="ind-lead">{p}</p>
              ))}
            </Reveal>
          </div>
        </section>
      )}

      {/* 4c — concrete use cases */}
      {guide && (
        <section className="ind-section ind-section-alt" aria-labelledby="ind-uses-h">
          <div className="wrap">
            <Reveal className="section-head">
              <div className="eyebrow" style={{ justifyContent: 'center' }}>use cases</div>
              <h2 id="ind-uses-h">How to use {industry.singular} leads</h2>
              <p>Three practical ways teams turn a {industry.singular} list into conversations and customers.</p>
            </Reveal>
            <div className="ind-usecase-grid">
              {guide.uses.map((u, i) => (
                <Reveal key={u.t} delay={i * 0.08} className="ind-card ind-usecase">
                  <span className="ind-usecase-num">{i + 1}</span>
                  <h3>{u.t}</h3>
                  <p>{u.d}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4d — outreach tips */}
      {guide && (
        <section className="ind-section" aria-labelledby="ind-tips-h">
          <div className="wrap ind-narrow">
            <Reveal className="ind-card ind-card-accent">
              <h2 id="ind-tips-h" className="ind-h3">Outreach tips for {industry.name.toLowerCase()}</h2>
              <ul className="ind-check-list">
                {guide.tips.map((t) => <li key={t}>{t}</li>)}
              </ul>
            </Reveal>
          </div>
        </section>
      )}

      {/* 5 — FAQ (reuses the site's existing accordion styles) */}
      <section className="ind-section ind-section-alt" aria-labelledby="ind-faq-h">
        <div className="wrap ind-narrow">
          <Reveal className="section-head">
            <div className="eyebrow" style={{ justifyContent: 'center' }}>questions</div>
            <h2 id="ind-faq-h">{industry.name} lead list: FAQs</h2>
          </Reveal>
          <div className="faq-acc-list ind-faq-list">
            {faqs.map((item, idx) => (
              <div key={item.q} className={`faq-acc-item${openIndex === idx ? ' is-open' : ''}`}>
                <button
                  type="button"
                  className="faq-acc-question"
                  onClick={() => setOpenIndex((c) => (c === idx ? -1 : idx))}
                  aria-expanded={openIndex === idx}
                >
                  <span className="faq-acc-tag">Q{idx + 1}</span>
                  <span className="faq-acc-q-text">{item.q}</span>
                  <span className="faq-acc-chevron" aria-hidden="true"><Chevron /></span>
                </button>
                <div className="faq-acc-answer-wrap">
                  <div className="faq-acc-answer-inner">
                    <p className="faq-acc-answer">{item.a}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6 — internal links: related + all industries (crawlable <a> tags) */}
      <section className="ind-section" aria-labelledby="ind-more-h">
        <div className="wrap">
          <Reveal className="section-head">
            <div className="eyebrow" style={{ justifyContent: 'center' }}>explore more</div>
            <h2 id="ind-more-h">Related lead lists</h2>
          </Reveal>
          <div className="ind-related-grid">
            {related.map((r) => (
              <Link key={r.slug} to={`/${r.slug}`} className="ind-related-card">
                <span className="ind-card-icon"><IndustryIcon name={r.icon} /></span>
                <span>
                  <strong>{r.name} lead list</strong>
                  <small>{r.tagline}</small>
                </span>
              </Link>
            ))}
          </div>

          <h3 className="ind-all-title">All industries</h3>
          <div className="ind-chip-row">
            {INDUSTRIES.map((i) => (
              <Link
                key={i.slug}
                to={`/${i.slug}`}
                className={`ind-chip${i.slug === industry.slug ? ' is-current' : ''}`}
                aria-current={i.slug === industry.slug ? 'page' : undefined}
              >
                {i.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 7 — closing CTA */}
      <section className="ind-section ind-cta-section">
        <div className="wrap">
          <div className="ind-cta">
            <h2>Ready to build your {industry.singular} list?</h2>
            <p>Run your first search now. Pick a location, click start, export to Excel.</p>
            <button type="button" className="btn ind-cta-btn" onClick={scrollToTool}>
              Generate {industry.singular} leads
            </button>
          </div>
        </div>
      </section>
    </>
  );
}