import React from 'react';
import { useTilt } from '../utils/useTilt.js';
import Reveal from './Reveal.jsx';

// Step 5 — recolored to lead with the brand color (matches the reference,
// which always puts the brand hue on the first feature) and close with a
// genuine green/teal accent on the last card. Order unchanged — it already
// matched the reference's Accurate → Fast → Secure → Export sequence.
const FEATURES = [
  {
    title: 'Accurate Results',
    desc: 'We collect real businesses with publicly listed contact details.',
    color: 'brand',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M20 6L9 17l-5-5" />
      </svg>
    ),
  },
  {
    title: 'Lightning Fast',
    desc: 'Get hundreds of leads in seconds, not hours.',
    color: 'coral',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
      </svg>
    ),
  },
  {
    title: 'Secure & Private',
    desc: 'Your searches are private and your data is 100% safe with us.',
    color: 'sky',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2l8 4v6c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10V6l8-4z" />
      </svg>
    ),
  },
  {
    title: 'Export Easily',
    desc: 'Download your leads in Excel format with one click.',
    color: 'green',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
      </svg>
    ),
  },
];

// Step 7 — each card gets its own tilt hook instance, so it must live in its
// own component (calling hooks inside .map on the parent would break the
// rules of hooks).
function WhyCard({ f }) {
  const tilt = useTilt({ max: 8, scale: 1.03, perspective: 900, lift: 6 });

  return (
    <div className="why-card tilt-card" ref={tilt.ref} {...tilt.handlers}>
      <div className="tilt-glare" aria-hidden="true" />
      <div className={`why-icn why-icn-${f.color}`}>{f.icon}</div>
      <h3>{f.title}</h3>
      <p>{f.desc}</p>
    </div>
  );
}

export default function WhyChooseUs() {
  return (
    <section id="why-choose-us" className="why-choose">
      <div className="wrap">
        <Reveal as="div" className="section-head">
          <div className="eyebrow" style={{ justifyContent: 'center' }}>why choose us</div>
          {/* Step 5 — optional secondary link, points at HowItWorks
              (a real existing section) rather than a fake destination. */}
        </Reveal>
        <div className="why-grid">
          {FEATURES.map((f, idx) => (
            // Step 8 — cards fade up on scroll, staggered by index.
            <Reveal as="div" key={f.title} delay={idx * 0.1}>
              <WhyCard f={f} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}