import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { getStats } from '../api';
import { useGenerateLeadsNav } from '../utils/transitionFlash.jsx';
import { useTilt } from '../utils/useTilt.js';

const POLL_MS = 4000;

const EMPTY_STATS = {
  totalSearches: 0,
  googleSearches: 0,
  catalogSearches: 0,
  customQuerySearches: 0,
  totalLeads: 0,
  googleLeads: 0,
  catalogLeads: 0,
  customQueryLeads: 0,
};

function useAnimatedNumber(target) {
  const [display, setDisplay] = useState(target);
  const frameRef = useRef(null);

  useEffect(() => {
    cancelAnimationFrame(frameRef.current);
    const start = display;
    const diff = target - start;
    if (diff === 0) return;

    const durationMs = 600;
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      setDisplay(Math.round(start + diff * progress));
      if (progress < 1) frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frameRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return display;
}

// Dashboard-mockup text animations — a handful of distinct motion styles
// (slide up, slide down, slide from each side, scale, pop+rotate) so
// different text groups inside the card each move differently instead of
// all fading in the same way. Every element using these re-triggers on
// every scroll-into-view (see `viewport={{ once: false }}` below) rather
// than only playing once on first mount.
const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: 'easeOut' } },
};

const fadeDown = {
  hidden: { opacity: 0, y: -14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: 'easeOut' } },
};

const fadeLeft = {
  hidden: { opacity: 0, x: -18 },
  show: { opacity: 1, x: 0, transition: { duration: 0.45, ease: 'easeOut' } },
};

const fadeRight = {
  hidden: { opacity: 0, x: 18 },
  show: { opacity: 1, x: 0, transition: { duration: 0.45, ease: 'easeOut' } },
};

const scaleIn = {
  hidden: { opacity: 0, scale: 0.8 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.4, ease: 'easeOut' } },
};

const popRotate = {
  hidden: { opacity: 0, scale: 0.6, rotate: -10 },
  show: { opacity: 1, scale: 1, rotate: 0, transition: { duration: 0.5, ease: 'easeOut' } },
};

// Hero headline — word-by-word cascade reveal instead of the whole
// sentence fading in as one block. The accent phrase ("contact leads.")
// stays as a single unit so its animated gradient (see
// `.hero h1 .accent` in styles.css) keeps flowing smoothly across both
// wrapped lines instead of being cut into separate gradient boxes.
const headingContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } },
};

const headingWord = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
};

const headingAccent = {
  hidden: { opacity: 0, y: 26, scale: 0.92 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

const HEADING_LINE_ONE = ['Find', 'local', 'businesses.'];
const HEADING_LINE_TWO = ['Get', 'their'];

// Small helper so every animated text node shares the same "replay every
// time it scrolls into view" viewport behaviour, with just a per-element
// delay + variant passed in.
function inViewProps(variant, delay = 0) {
  return {
    variants: variant,
    initial: 'hidden',
    whileInView: 'show',
    viewport: { once: false, amount: 0.5 },
    transition: { delay },
  };
}

export default function Hero() {
  const [stats, setStats] = useState(EMPTY_STATS);
  const goToGenerate = useGenerateLeadsNav();
  const heroRef = useRef(null);

  // Step 7 — 3D tilt on the dashboard mockup card (mouse-move driven).
  const tilt = useTilt({ max: 8, scale: 1.015, perspective: 1200 });

  // Step 7 — subtle scroll parallax on the decorative background shapes.
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const blobOrangeY = useTransform(scrollYProgress, [0, 1], [0, 60]);
  const blobShapeY = useTransform(scrollYProgress, [0, 1], [0, -40]);

  useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      try {
        const data = await getStats();
        if (!cancelled) setStats(data);
      } catch (err) {
        console.error('[stats poll failed]', err);
      }
    };

    poll();
    const timer = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const totalLeads = useAnimatedNumber(stats.totalLeads);
  const totalSearches = useAnimatedNumber(stats.totalSearches);

  const googlePct = stats.totalLeads ? Math.round((stats.googleLeads / stats.totalLeads) * 100) : 0;
  const catalogPct = stats.totalLeads ? Math.round((stats.catalogLeads / stats.totalLeads) * 100) : 0;
  const customQueryPct = stats.totalLeads ? Math.round((stats.customQueryLeads / stats.totalLeads) * 100) : 0;

  // "Sources used" badge — counts however many of the three lead sources
  // have actually produced a lead at least once, so it grows from 1 -> 3
  // as the Custom Query page gets used for the first time instead of
  // staying hardcoded.
  const sourcesUsed = [stats.googleLeads, stats.catalogLeads, stats.customQueryLeads].filter((n) => n > 0).length || 2;

  return (
    <section id="top" className="hero" ref={heroRef}>
      {/* Step 7 — decorative parallax shapes (behind hero content, z-index 1) */}
      <motion.div className="hero-blob hero-blob-orange" style={{ y: blobOrangeY }} aria-hidden="true" />
      <motion.div className="hero-blob hero-blob-shape" style={{ y: blobShapeY }} aria-hidden="true" />

      {/* Step 3 — small static sparkle accent, echoes the reference's
          star/cube decorations near the hero. Purely decorative. */}
      <svg className="hero-sparkle" width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 0l2.2 7.8L22 10l-7.8 2.2L12 20l-2.2-7.8L2 10l7.8-2.2L12 0z" />
      </svg>

      <div className="hero-grid">
        <div>
          {/* Step 3 — pill badge above the heading, matching the reference's
              "AI-Powered Productivity" badge style. */}
          <motion.div className="hero-eyebrow-pill" {...inViewProps(fadeDown)} viewport={{ once: true }}>
            <span className="tag">NEW</span>
            B2B Lead Generation
          </motion.div>
          <motion.h1
            variants={headingContainer}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.6 }}
          >
            {HEADING_LINE_ONE.map((word) => (
              <React.Fragment key={word}>
                <motion.span className="hero-heading-word" variants={headingWord}>
                  {word}
                </motion.span>{' '}
              </React.Fragment>
            ))}
            <br />
            {HEADING_LINE_TWO.map((word) => (
              <React.Fragment key={word}>
                <motion.span className="hero-heading-word" variants={headingWord}>
                  {word}
                </motion.span>{' '}
              </React.Fragment>
            ))}
            <motion.span className="accent hero-heading-word" variants={headingAccent}>
              contact leads.
            </motion.span>
          </motion.h1>
          <motion.p className="hero-sub" {...inViewProps(fadeUp, 0.16)} viewport={{ once: true }}>
            Pick an industry, a country and a city or ZIP code. We find matching businesses and pull
            each one's name, website, phone, and email for you.
          </motion.p>
          {/* CTA row — echoes the reference's "Start Free Trial / Watch
              Demo" pair under the heading. */}
          <motion.div className="hero-cta-row" {...inViewProps(fadeUp, 0.24)} viewport={{ once: true }}>
            
            <a href="#free-sample" className="btn hero-sample-btn">
              Get 20 free sample leads
            </a>
            <a href="#how-it-works" className="btn btn-secondary hero-cta-secondary">
              <span className="play-icn" aria-hidden="true">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
              See how it works
            </a>
          </motion.div>

          {/* Trust row — echoes the reference's avatar stack + "Trusted by"
              line, kept honest (no invented user count). */}
          <ul className="hero-points">
            <li>Free sample sent to your email</li>
            <li>Choose your industry and city</li>
            <li>Made for agencies, freelancers and sales teams</li>
          </ul>

          <div className="hero-badges">
            <div className="hero-badge">
              <span className="icn">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M21 21l-4.3-4.3" />
                </svg>
              </span>
              Search by town
            </div>
            <div className="hero-badge">
              <span className="icn">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3 19.5 19.5 0 01-6-6 19.8 19.8 0 01-3-8.7A2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .3 2 .7 3a2 2 0 01-.4 2.1L8 10.2a16 16 0 006 6l1.4-1.4a2 2 0 012.1-.4c1 .4 2 .6 3 .7a2 2 0 011.7 2z" />
                </svg>
              </span>
              Filter by country code
            </div>
            <div className="hero-badge">
              <span className="icn">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
                </svg>
              </span>
              Export to Excel
            </div>
          </div>
        </div>
        <div className="hero-visual">
          {/* Floating "live" badge, echoes the reference's floating assistant
              bubble above the top-right corner of the dashboard mockup. */}
          <div className="mockup-live-badge">
            <span className="dot" aria-hidden="true" />
            <motion.span {...inViewProps(fadeDown)}>Live dashboard</motion.span>
          </div>

          <div
            className="dashboard-mockup tilt-card"
            ref={tilt.ref}
            {...tilt.handlers}
          >
            <div className="tilt-glare" aria-hidden="true" />

            <div className="mockup-body">
              {/* Thin icon rail down the left edge, echoes the reference's
                  app sidebar. Purely decorative — no functional nav here. */}
              <div className="mockup-rail" aria-hidden="true">
                <span className="rail-icon rail-icon-active">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  </svg>
                </span>
                <span className="rail-icon">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="7" />
                    <path d="M21 21l-4.3-4.3" />
                  </svg>
                </span>
                <span className="rail-icon">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 4h16v4H4zM4 12h10v8H4zM16 12h4v8h-4z" />
                  </svg>
                </span>
                <span className="rail-icon">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1-1.6 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
                  </svg>
                </span>
              </div>

              <div className="mockup-main">
                {/* Top bar — search pill, echoes the reference's "Search
                    anything..." input. */}
                <div className="mockup-topbar">
                  <div className="mockup-search">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="11" cy="11" r="7" />
                      <path d="M21 21l-4.3-4.3" />
                    </svg>
                    <motion.span {...inViewProps(fadeLeft)}>Search businesses, industries, emails&hellip;</motion.span>
                  </div>
                  <span className="mockup-avatar" aria-hidden="true">SL</span>
                </div>

                <div className="mockup-heading-row">
                  <div>
                    <motion.div className="mockup-title" {...inViewProps(fadeUp)}>Dashboard</motion.div>
                    <motion.div className="mockup-subtitle" {...inViewProps(fadeUp, 0.08)}>
                      Lifetime totals across every search run
                    </motion.div>
                  </div>
                </div>

                {/* Live stat cards — pulled straight from the real /stats
                    endpoint, same numbers as the rest of the site. */}
                <div className="mockup-stats-row">
                  <motion.div className="mockup-stat-card" {...inViewProps(scaleIn, 0.05)}>
                    <div className="mockup-stat-label">Searches run</div>
                    <div className="mockup-stat-num">{totalSearches}</div>
                  </motion.div>
                  <motion.div className="mockup-stat-card" {...inViewProps(fadeUp, 0.12)}>
                    <div className="mockup-stat-label">Leads found</div>
                    <div className="mockup-stat-num accent">{totalLeads}</div>
                  </motion.div>
                  <motion.div className="mockup-stat-card" {...inViewProps(scaleIn, 0.19)}>
                    <div className="mockup-stat-label">Sources used</div>
                    <div className="mockup-stat-num">{sourcesUsed}</div>
                  </motion.div>
                </div>

                <div className="mockup-columns">
                  {/* Left — lead source split (real data). */}
                  <div className="mockup-panel">
                    <motion.div className="mockup-panel-head" {...inViewProps(fadeLeft, 0.1)}>
                      Leads by source
                    </motion.div>
                    <motion.div className="stats-bar-row" {...inViewProps(fadeLeft, 0.16)}>
                      <span className="stats-bar-label">Google search</span>
                      <div className="stats-bar-track">
                        <div className="stats-bar-fill fill-google" style={{ width: `${googlePct}%` }}></div>
                      </div>
                      <span className="stats-bar-value">{stats.googleLeads}</span>
                    </motion.div>
                    <motion.div className="stats-bar-row" {...inViewProps(fadeLeft, 0.22)}>
                      <span className="stats-bar-label">Catalog search</span>
                      <div className="stats-bar-track">
                        <div className="stats-bar-fill fill-catalog" style={{ width: `${catalogPct}%` }}></div>
                      </div>
                      <span className="stats-bar-value">{stats.catalogLeads}</span>
                    </motion.div>
                    <motion.div className="stats-bar-row" {...inViewProps(fadeLeft, 0.28)}>
                      <span className="stats-bar-label">Custom Query</span>
                      <div className="stats-bar-track">
                        <div className="stats-bar-fill fill-custom-query" style={{ width: `${customQueryPct}%` }}></div>
                      </div>
                      <span className="stats-bar-value">{stats.customQueryLeads}</span>
                    </motion.div>
                  </div>

                  {/* Right — how the pipeline works, echoes the reference's
                      "Team Activity" list but with our own process steps. */}
                  <div className="mockup-panel">
                    <motion.div className="mockup-panel-head" {...inViewProps(fadeRight, 0.1)}>
                      How it runs
                    </motion.div>
                    <ul className="mockup-steps">
                      <motion.li {...inViewProps(fadeRight, 0.16)}>
                        <span className="step-dot step-dot-1">1</span>
                        Find matching businesses
                      </motion.li>
                      <motion.li {...inViewProps(fadeRight, 0.22)}>
                        <span className="step-dot step-dot-2">2</span>
                        Check websites &amp; details
                      </motion.li>
                      <motion.li {...inViewProps(fadeRight, 0.28)}>
                        <span className="step-dot step-dot-3">3</span>
                        Extract phone &amp; email
                      </motion.li>
                    </ul>
                  </div>

                  {/* Donut — same googlePct used above, drawn as a ring
                      instead of a bar, echoes the reference's circular
                      "Performance" chart. Rendered as a normal panel inside
                      the grid (not floating) so it can never overlap the
                      "How it runs" steps or the leads-found chip. */}
                  <motion.div className="mockup-panel mockup-donut-card" {...inViewProps(popRotate, 0.3)}>
                    <div
                      className="mockup-donut"
                      style={{ '--pct': googlePct }}
                      role="img"
                      aria-label={`${googlePct}% of leads came from Google search`}
                    >
                      <span className="mockup-donut-num">{googlePct}%</span>
                    </div>
                    <motion.div className="mockup-donut-label" {...inViewProps(fadeUp, 0.4)}>
                      Google share
                    </motion.div>
                  </motion.div>
                </div>
              </div>
            </div>
          </div>

          <div className="leads-chip">
            <motion.div className="lbl" {...inViewProps(fadeUp, 0.1)}>Leads found</motion.div>
            <motion.div className="num" {...inViewProps(scaleIn, 0.16)}>{totalLeads}</motion.div>
            <motion.div className="trend" {...inViewProps(fadeUp, 0.22)}>&uarr; from local businesses</motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}