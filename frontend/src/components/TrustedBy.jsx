import React from 'react';
import Reveal from './Reveal.jsx';

// Step 16 — "How it finds your leads" timeline reworked from rectangular
// cards to plain circular step markers (no boxes at all): a connecting
// line runs straight through the center of each icon circle, with a
// pulsing ring around the circle and the step label/title/description
// sitting underneath as free text — no card background, border, or
// shadow box around the copy. Same four real pieces the tool is built
// on, same colors, just a rounder shape.
const BUILT_ON = [
  {
    step: 'Step 01',
    label: 'Google Search',
    desc: 'We search Google for businesses matching your industry and location.',
    color: 'var(--teal)',
    soft: 'var(--violet-light)',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-4.3-4.3" />
      </svg>
    ),
  },
  {
    step: 'Step 02',
    label: 'Business websites',
    desc: "Each business website is opened and scanned for publicly listed contact details.",
    color: 'var(--blue)',
    soft: 'var(--sky-light)',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M6 9l1-5h10l1 5" />
        <path d="M4 9h16l-1.2 10a2 2 0 01-2 1.8H7.2a2 2 0 01-2-1.8L4 9z" />
        <path d="M9 12a3 3 0 006 0" />
      </svg>
    ),
  },
  {
    step: 'Step 03',
    label: 'Excel export',
    desc: 'Verified names, phones, and emails are packaged into one ready-to-use file.',
    color: 'var(--coral)',
    soft: '#fff1e8',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18M9 21V9" />
      </svg>
    ),
  },
  {
    step: 'Step 04',
    label: 'Node.js backend',
    desc: 'A lightweight Node.js pipeline runs the whole search-to-export process for you.',
    color: 'var(--pink)',
    soft: 'var(--pink-light)',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2l9 5v10l-9 5-9-5V7l9-5z" />
        <path d="M12 22V12M21 7l-9 5-9-5" />
      </svg>
    ),
  },
];

export default function TrustedBy() {
  return (
    <section className="trusted-by">
      <div className="wrap">
        <Reveal as="div" className="trusted-by-inner">
          <p className="trusted-by-caption">How it finds your leads</p>

          <div className="timeline-infographic">
            {/* Animated through-line connecting every circle — purely
                decorative, sits behind the circles (which have an opaque
                background, so the line visually "enters" and "exits"
                each one instead of overlapping the icon). */}
            <span className="timeline-connector" aria-hidden="true" />

            {BUILT_ON.map((item, i) => (
              <Reveal
                as="div"
                className="timeline-item"
                key={item.label}
                delay={i * 0.1}
                style={{ '--tl-color': item.color, '--tl-color-soft': item.soft, '--tl-i': i }}
              >
                <span className="timeline-circle">
                  <span className="timeline-circle-ping" aria-hidden="true" />
                  <span className="timeline-icon">{item.icon}</span>
                </span>

                <div className="timeline-text">
                  <div className="timeline-step">{item.step}</div>
                  <div className="timeline-label">{item.label}</div>
                  <p className="timeline-desc">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}