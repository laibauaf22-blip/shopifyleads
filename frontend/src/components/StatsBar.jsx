import React, { useEffect, useRef, useState } from 'react';
import Reveal from './Reveal.jsx';
import { getStats } from '../api';

// Step 11 (Polish & test) — "confirm no fake data was introduced anywhere...
// every number/claim on the page must be either real product data (already-
// existing stats endpoint) or removed."
//
// This section used to show 4 fabricated numbers ("50K+ Stores Scanned",
// "20K+ Happy Users", "1M+ Leads Generated", "20+ Countries Supported") that
// were never wired to anything — "Happy Users" and "Countries Supported"
// don't even correspond to anything the backend tracks
// (backend/src/services/statsService.js only records totalSearches,
// googleSearches, catalogSearches, totalLeads, googleLeads, catalogLeads).
//
// Fix: poll the SAME /api/scrape/stats endpoint Hero.jsx already uses (see
// Hero.jsx's useAnimatedNumber + poll effect) and show only real lifetime
// counters. Numbers animate the same way Hero's do, for visual consistency.
const POLL_MS = 4000;

const EMPTY_STATS = {
  totalSearches: 0,
  googleSearches: 0,
  catalogSearches: 0,
  totalLeads: 0,
  googleLeads: 0,
  catalogLeads: 0,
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

function formatCount(n) {
  // Real numbers, lightly abbreviated once they get large — never rounded
  // up into a fake-looking "50K+" style claim while the true value is 0.
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1)}K`;
  return String(n);
}

export default function StatsBar() {
  const [stats, setStats] = useState(EMPTY_STATS);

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
  const googleLeads = useAnimatedNumber(stats.googleLeads);
  const catalogLeads = useAnimatedNumber(stats.catalogLeads);

  const STATS = [
    {
      value: formatCount(totalLeads),
      label: 'Leads Found',
      color: 'teal',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 9l1-5h16l1 5M4 9v10a1 1 0 001 1h14a1 1 0 001-1V9M4 9h16M9 21v-6h6v6" />
        </svg>
      ),
    },
    {
      value: formatCount(totalSearches),
      label: 'Searches Run',
      color: 'coral',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.3-4.3" />
        </svg>
      ),
    },
    {
      value: formatCount(googleLeads),
      label: 'Leads via Google Search',
      color: 'sky',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 20V10M12 20V4M6 20v-6" />
        </svg>
      ),
    },
    {
      value: formatCount(catalogLeads),
      label: 'Leads via Catalog Search',
      color: 'violet',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9l1-5h10l1 5" />
          <path d="M4 9h16l-1.2 10a2 2 0 01-2 1.8H7.2a2 2 0 01-2-1.8L4 9z" />
          <path d="M9 12a3 3 0 006 0" />
        </svg>
      ),
    },
  ];

  return (
    <section id="stats" className="stats-bar-section">
      <div className="wrap">
        <div className="stats-strip">
          {STATS.map((s, idx) => (
            // Step 8 (earlier) — each stat fades up on scroll, staggered by order.
            <Reveal as="div" className="stats-strip-item" key={s.label} delay={idx * 0.1}>
              <span className={`stats-strip-icn stats-strip-icn-${s.color}`}>{s.icon}</span>
              <span className="stats-strip-text">
                <span className="stats-strip-value">{s.value}</span>
                <span className="stats-strip-label">{s.label}</span>
              </span>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}