import React, { useCallback, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { scrollToSection } from '../utils/scrollToSection.js';
import { INDUSTRIES } from '../data/industries.js';
import { COMPETITORS } from '../data/comparisons.js';
import { ANSWERS } from '../data/answers.js';
import './industry.css';
import './footerSocial.css';

// Sanomads official social profiles (taken from sanomads.com's own links).
// To change a link later, just edit the `href` here.
const SOCIAL_LINKS = [
  {
    name: 'LinkedIn',
    href: 'https://www.linkedin.com/company/sanomads',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect x="2" y="9" width="4" height="12" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/sanomads/',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    ),
  },
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/sanomads.us',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    ),
  },
  {
    name: 'YouTube',
    href: 'https://www.youtube.com/@sanomads',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
        <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
      </svg>
    ),
  },
  {
    name: 'X (Twitter)',
    href: 'https://twitter.com/sanomadsUS',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
      </svg>
    ),
  },
];

// Step 11 — decorative rising bubbles for the footer. Randomized once per
// mount (position / size / duration / delay) via CSS custom properties, then
// animated purely in CSS (see .footer-bubble / @keyframes footer-bubble-rise
// in styles.css) so there's no per-frame JS work.
const BUBBLE_COUNT = 18;

function useFooterBubbles() {
  return useMemo(
    () =>
      Array.from({ length: BUBBLE_COUNT }, (_, i) => ({
        id: i,
        style: {
          '--bx': `${Math.round(Math.random() * 100)}%`,
          '--bs': `${4 + Math.round(Math.random() * 10)}px`,
          '--bd': `${8 + Math.random() * 10}s`,
          '--bdel': `${(Math.random() * 12).toFixed(2)}s`,
          '--bx-drift': `${Math.round(Math.random() * 40 - 20)}px`,
        },
      })),
    []
  );
}

// Step 10 — Footer redesign.
// Previously: white background, 4 columns, with "FAQs" repeated in both
// the Product and Resources columns and a "Company" column that held
// nothing but a second copy of the Contact link — dead weight, not real
// content. Rebuilt as a single dark-navy bar (matching the header's navy
// pill nav, so the page now has a deliberate dark/light "bookend") with
// one nav row instead of three overlapping ones.
export default function Footer() {
  const location = useLocation();
  const navigate = useNavigate();
  const bubbles = useFooterBubbles();

  // Same section-scroll logic as Header.jsx — Footer renders on both
  // LandingPage ("/") and LeadsPage ("/generate"), so Home/FAQs/Contact
  // need to work from either route.
  const handleSectionNav = useCallback(
    (id) => (e) => {
      e.preventDefault();
      if (location.pathname === '/') {
        scrollToSection(id);
      } else {
        navigate(`/#${id}`);
      }
    },
    [location.pathname, navigate]
  );

  return (
    <footer>
      {/* eslint-disable-next-line react/no-danger */}
      <div style={{ display: 'none' }} dangerouslySetInnerHTML={{ __html: '<!-- Built by Lakhan -->' }} />
      <div className="footer-bubbles" aria-hidden="true">
        {bubbles.map((b) => (
          <span key={b.id} className="footer-bubble" style={b.style} />
        ))}
      </div>
      <div className="wrap">
        <div className="footer-inner">
          <div className="footer-col footer-col-brand">
            <a href="/#top" className="footer-logo" onClick={handleSectionNav('top')}>
              <img src="/logo.png" alt="Scrappx logo" className="logo-mark" width="28" height="22" loading="lazy" style={{ width: 'auto', height: 28, objectFit: 'contain' }} />
              Scrappx
            </a>

            <p className="footer-tagline">
              Find local business leads in any city or ZIP code. Get names, websites, phone numbers
              and emails in minutes, ready to export.
            </p>
          </div>

          <div className="footer-col footer-col-links">
            <nav className="footer-nav" aria-label="Footer">
              <a href="/#top" onClick={handleSectionNav('top')}>Home</a>
              <Link to="/custom-query">Custom Query</Link>
              <Link to="/generate">Shopify leads</Link>
              <Link to="/blog">Blog</Link>
              <a href="/#faq" onClick={handleSectionNav('faq')}>FAQs</a>
              <Link to="/contact">Contact</Link>
            </nav>

            <div className="footer-social" aria-label="Sanomads on social media">
              {SOCIAL_LINKS.map((item) => (
                <a
                  key={item.name}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Sanomads on ${item.name}`}
                  title={item.name}
                  className="footer-social-link"
                >
                  {item.icon}
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Internal links to every industry page (good for SEO + navigation).
            Built from data/industries.js. */}
        <nav className="footer-industries" aria-label="Lead lists by industry">
          <h3>Lead lists by industry</h3>
          <ul>
            {INDUSTRIES.map((industry) => (
              <li key={industry.slug}>
                <Link to={`/${industry.slug}`}>{industry.name} leads</Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Comparison pages: internal links to every /compare/<slug> page
            (good for SEO + navigation). Built from data/comparisons.js. */}
        <nav className="footer-industries footer-compare" aria-label="Scrappx compared with other lead generation tools">
          <h3>Scrappx vs other lead tools</h3>
          <ul>
            {COMPETITORS.map((c) => (
              <li key={c.slug}>
                <Link to={`/compare/${c.slug}`}>Scrappx vs {c.short}</Link>
              </li>
            ))}
            <li>
              <Link to="/compare">Compare all tools</Link>
            </li>
          </ul>
        </nav>

        {/* Answers pages: internal links to every /answers/<slug> page
            (good for SEO + AI search). Built from data/answers.js. */}
        <nav className="footer-industries footer-compare" aria-label="Answers to common lead generation questions">
          <h3>Questions people ask AI &amp; search</h3>
          <ul>
            {ANSWERS.map((a) => (
              <li key={a.slug}>
                <Link to={`/answers/${a.slug}`}>{a.short}</Link>
              </li>
            ))}
            <li>
              <Link to="/answers">All Scrappx answers</Link>
            </li>
          </ul>
        </nav>

        <div className="footer-bottom">
          <span>&copy; {new Date().getFullYear()} Sanomads. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}