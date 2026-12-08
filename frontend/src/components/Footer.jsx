import React, { useCallback, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { scrollToSection } from '../utils/scrollToSection.js';
import { INDUSTRIES } from '../data/industries.js';
import { COMPETITORS } from '../data/comparisons.js';
import './industry.css';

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
              <a href="/#contact" onClick={handleSectionNav('contact')}>Contact</a>
            </nav>

            <div className="footer-contact-line">
              <a href="mailto:zeeshan@sanomads.us">zeeshan@sanomads.us</a>
              <span aria-hidden="true">&middot;</span>
              <a href="https://www.sanomads.com" target="_blank" rel="noopener noreferrer">
                www.sanomads.com
              </a>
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

        <div className="footer-bottom">
          <span>&copy; {new Date().getFullYear()} Sanomads. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}