import React from 'react';
import { Link } from 'react-router-dom';
import Reveal from './Reveal.jsx';
import { HOME_SEO_SECTIONS } from '../data/homeSeo.js';
import './seo-content.css';

// Crawlable, keyword-rich homepage section. Copy lives in data/homeSeo.js
// (shared with scripts/prerender.mjs so Google sees the same text in the
// static HTML). Laid out as a bento grid: intro card, step flow, data tiles,
// audience cards and a Shopify banner, with real <h2>/<h3> headings.
const I = {
  search: <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3" />,
  contact: <path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 21v-2a4 4 0 0 0-3-3.9" />,
  download: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />,
  building: <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4" />,
  globe: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .3 2 .7 3a2 2 0 0 1-.4 2.1L8 10.2a16 16 0 0 0 6 6l1.4-1.4a2 2 0 0 1 2.1-.4c1 .4 2 .6 3 .7a2 2 0 0 1 1.5 2z" />,
  mail: <path d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 6l9 7 9-7" />,
  pin: <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />,
  megaphone: <path d="M3 11v2a1 1 0 0 0 1 1h3l8 5V5L7 10H4a1 1 0 0 0-1 1zM19 8a5 5 0 0 1 0 8" />,
  code: <path d="M16 18l6-6-6-6M8 6l-6 6 6 6" />,
  user: <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />,
};

function Icon({ name }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {I[name]}
    </svg>
  );
}

export default function SeoContent() {
  const sec = Object.fromEntries(HOME_SEO_SECTIONS.map((x) => [x.id, x]));
  const what = sec['what-is'];
  const how = sec['how-to-find-leads'];
  const data = sec['data-you-get'];
  const who = sec['who-uses'];
  const shop = sec['shopify-leads'];

  return (
    <section id="about-leads" className="seo-section" aria-labelledby="seo-main-heading">
      <div className="wrap">
        <Reveal as="div" className="section-head">
          <div className="eyebrow" style={{ justifyContent: 'center' }}>B2B lead generation</div>
          <h2 id="seo-main-heading">B2B lead lists with phone numbers &amp; emails, by city or ZIP</h2>
          <p>Find local business leads in any industry and export them to Excel in minutes.</p>
        </Reveal>

        <div className="seo-bento">
          {/* 1. What is */}
          <Reveal as="article" className="seo-tile seo-what" y={20}>
            <h3>{what.heading}</h3>
            <p>{what.intro}</p>
            <ul className="seo-chips">
              {what.items.map((it) => (
                <li key={it.t}>
                  <span className="seo-ico"><Icon name={it.icon} /></span>
                  <span><strong>{it.t}</strong><em>{it.d}</em></span>
                </li>
              ))}
            </ul>
          </Reveal>

          {/* 2. How it works - stepper */}
          <Reveal as="article" className="seo-tile seo-how" y={20}>
            <h3>{how.heading}</h3>
            <p className="seo-sub">{how.intro}</p>
            <ol className="seo-steps">
              {how.items.map((it, i) => (
                <li key={it.t}>
                  <span className="seo-step-num">{i + 1}</span>
                  <strong>{it.t}</strong>
                  <span>{it.d}</span>
                </li>
              ))}
            </ol>
            <p className="seo-note">{how.note}</p>
          </Reveal>

          {/* 3. Data you get - icon tiles */}
          <Reveal as="article" className="seo-tile seo-data" y={20}>
            <h3>{data.heading}</h3>
            <ul className="seo-data-grid">
              {data.items.map((it) => (
                <li key={it.t}>
                  <span className="seo-ico"><Icon name={it.icon} /></span>
                  <strong>{it.t}</strong>
                  <span>{it.d}</span>
                </li>
              ))}
            </ul>
          </Reveal>

          {/* 4. Who uses - audience cards */}
          <Reveal as="article" className="seo-tile seo-who" y={20}>
            <h3>{who.heading}</h3>
            <p className="seo-sub">{who.intro}</p>
            <ul className="seo-who-grid">
              {who.items.map((it) => (
                <li key={it.t}>
                  <span className="seo-ico seo-ico-solid"><Icon name={it.icon} /></span>
                  <strong>{it.t}</strong>
                  <span>{it.d}</span>
                </li>
              ))}
            </ul>
          </Reveal>

          {/* 5. Shopify banner */}
          <Reveal as="article" className="seo-tile seo-shopify" y={20}>
            <div>
              <h3>{shop.heading}</h3>
              <p>{shop.intro}</p>
            </div>
            <Link to={shop.cta.to} className="btn btn-primary seo-shopify-btn">{shop.cta.label}</Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}