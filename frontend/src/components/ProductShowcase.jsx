import React, { useState } from 'react';
import Reveal from './Reveal.jsx';
import SalesContactModal from './SalesContactModal.jsx';
import { useTilt } from '../utils/useTilt.js';

// Step 6 — "See it in action" split section, redesigned to follow the
// Flowora reference layout more closely:
//   left  = a framed visual (browser + radar-scan illustration, reusing
//           the same UI-mockup language as the Hero's `.code-card`) with
//           two floating "chip" cards overlapping its edges — mirrors the
//           reference's "Landing Page Design In Progress" / "Client
//           Feedback Pending" floating cards over the hero photo.
//   right = eyebrow + heading + checklist + CTA, then a small tilted
//           device mockup (reusing the real ResultsTable column headers)
//           sitting in front of a soft blob — mirrors the reference's
//           tilted phone mockup with a blob behind it.
// No hand-drawn person is used anywhere (an earlier version tried that
// and it came out looking off/uncanny) — everything here is UI chrome,
// icons and the theme's own color tokens, so it recolors automatically
// if the palette in styles.css ever changes.
const CHECKLIST = [
  'Pick an industry and a country',
  'We scan matching businesses',
  'Extract phone & email automatically',
  'Export to Excel in one click',
];

function CheckIcon({ width = 13, height = 13 }) {
  return (
    <svg width={width} height={height} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

function StoreIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 9l1.5-5h15L21 9" />
      <path d="M3 9a2 2 0 004 0 2 2 0 004 0 2 2 0 004 0 2 2 0 004 0" />
      <path d="M5 9v10h14V9" />
      <path d="M9 21v-6h6v6" />
    </svg>
  );
}

function EmailIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </svg>
  );
}

function ShowcaseIllustration() {
  // Six "store card" tiles in a browser window; the 5th one (index 4, the
  // one under the magnifying glass) is the "match" — highlighted with a
  // violet ring + check badge, with its phone/email pulled out into two
  // small floating pills. This is a literal picture of what the product
  // does (scan stores, find a real one, extract its contacts) rather than
  // an abstract radar graphic that had no obvious connection to leads.
  const CARD_W = 92;
  const CARD_H = 66;
  const GAP = 12;
  const START_X = 46;
  // Content area runs from y=94 to y=350 (256px tall); 2 rows of cards is
  // 144px tall, so center it instead of hugging the top and leaving a big
  // empty strip below.
  const START_Y = 94 + (256 - (CARD_H * 2 + GAP)) / 2;
  const cards = [0, 1, 2, 3, 4, 5].map((i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    return {
      x: START_X + col * (CARD_W + GAP),
      y: START_Y + row * (CARD_H + GAP),
    };
  });
  const match = cards[4];
  const matchCx = match.x + CARD_W / 2;
  const matchCy = match.y + CARD_H / 2;

  // Give each card a distinct status instead of making every non-matched
  // tile look identical — this is what actually makes the illustration
  // read as "here's what happens while it scans" rather than a static
  // decoration: some stores are still being checked, some get filtered
  // out for not matching, and one comes back a verified match.
  const CARD_STATE = {
    0: 'queued',
    1: 'checking',
    2: 'queued',
    3: 'queued',
    4: 'match',
    5: 'skip',
  };

  return (
    <svg
      className="product-showcase-photo"
      viewBox="0 0 400 400"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Illustration of a browser checking a grid of stores, skipping ones that don't match, and extracting the phone number and email from the one verified match"
    >
      <defs>
        <linearGradient id="showcaseBg" x1="0" y1="0" x2="400" y2="400" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f1eeff" />
          <stop offset="1" stopColor="#eaf4ff" />
        </linearGradient>
        <clipPath id="showcaseScreenClip">
          <rect x="34" y="94" width="332" height="256" rx="12" />
        </clipPath>
      </defs>

      <rect width="400" height="400" fill="url(#showcaseBg)" />

      {/* browser window frame */}
      <rect x="34" y="66" width="332" height="284" rx="16" fill="#ffffff" />
      <rect x="34" y="66" width="332" height="28" rx="10" fill="#f1eeff" />
      <circle cx="52" cy="80" r="4.5" fill="#ff8a4c" />
      <circle cx="68" cy="80" r="4.5" fill="#ffd166" />
      <circle cx="84" cy="80" r="4.5" fill="#17b890" />
      <rect x="106" y="75" width="160" height="10" rx="5" fill="#ffffff" />

      {/* browser content: grid of store cards, each mid-way through the
          scan/filter/extract pipeline */}
      <g clipPath="url(#showcaseScreenClip)">
        <rect x="34" y="94" width="332" height="256" fill="#f6f4ff" />

        {cards.map((c, i) => {
          const state = CARD_STATE[i];
          const isMatch = state === 'match';
          const isSkip = state === 'skip';
          const isChecking = state === 'checking';
          const cardOpacity = isSkip ? 0.55 : 1;
          const ringColor = isMatch ? '#6d4aff' : isChecking ? '#4fa8ff' : '#e8e3ff';
          const iconColor = isSkip ? '#c9c4e0' : isMatch ? '#6d4aff' : isChecking ? '#4fa8ff' : '#b9a6ff';
          const titleBarFill = isSkip ? '#e3ddef' : isMatch ? '#6d4aff' : isChecking ? '#4fa8ff' : '#e3ddff';
          const statusLabel =
            state === 'match' ? 'Verified match' : state === 'skip' ? 'No match' : state === 'checking' ? 'Checking…' : null;
          const statusColor = isMatch ? '#17b890' : isSkip ? '#a09bbd' : '#4fa8ff';

          return (
            <g key={i} opacity={cardOpacity}>
              <rect
                x={c.x}
                y={c.y}
                width={CARD_W}
                height={CARD_H}
                rx="10"
                fill="#ffffff"
                stroke={ringColor}
                strokeWidth={isMatch || isChecking ? 2 : 1.2}
                strokeDasharray={isChecking ? '3 3' : undefined}
              />
              {/* tiny shop-bag glyph */}
              <path
                d={`M${c.x + 12} ${c.y + 16} h14 l2 8 h-18 z`}
                fill="none"
                stroke={iconColor}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <rect x={c.x + 12} y={c.y + 30} width="34" height="4" rx="2" fill={titleBarFill} />

              {statusLabel ? (
                <text
                  x={c.x + 12}
                  y={c.y + 44}
                  fontSize="7.5"
                  fontFamily="Inter, sans-serif"
                  fontWeight="600"
                  fill={statusColor}
                >
                  {statusLabel}
                </text>
              ) : (
                <rect x={c.x + 12} y={c.y + 40} width="50" height="4" rx="2" fill="#eee9ff" />
              )}
              <rect
                x={c.x + 12}
                y={c.y + 50}
                width="26"
                height="4"
                rx="2"
                fill={isSkip ? '#eee9f5' : '#eee9ff'}
              />

              {isMatch && <circle cx={c.x + CARD_W - 12} cy={c.y + 12} r="8" fill="#17b890" />}
              {isMatch && (
                <path
                  d={`M${c.x + CARD_W - 16} ${c.y + 12} l3 3 l5 -6`}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {isSkip && (
                <g>
                  <circle cx={c.x + CARD_W - 12} cy={c.y + 12} r="8" fill="#e3ddef" />
                  <path
                    d={`M${c.x + CARD_W - 16} ${c.y + 8} l8 8 M${c.x + CARD_W - 16} ${c.y + 16} l8 -8`}
                    stroke="#a09bbd"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </g>
              )}
              {isChecking && (
                <g transform={`translate(${c.x + CARD_W - 12} ${c.y + 12})`}>
                  <circle r="8" fill="#eaf4ff" />
                  <circle r="3.4" cx="-1" cy="-1" fill="none" stroke="#4fa8ff" strokeWidth="1.3" />
                  <line x1="1.3" y1="1.3" x2="3" y2="3" stroke="#4fa8ff" strokeWidth="1.3" strokeLinecap="round" />
                </g>
              )}
            </g>
          );
        })}

        {/* magnifying glass hovering over the matched store */}
        <g transform={`translate(${matchCx + 14} ${matchCy - 10})`}>
          <circle r="17" fill="#ffffff" fillOpacity="0.55" stroke="#6d4aff" strokeWidth="2.4" />
          <line x1="12" y1="12" x2="24" y2="24" stroke="#6d4aff" strokeWidth="3.2" strokeLinecap="round" />
        </g>

        {/* dashed extraction lines from the matched card to the floating pills */}
        <path
          d={`M${matchCx} ${match.y} C ${matchCx + 6} ${match.y - 40}, ${matchCx + 30} ${match.y - 58}, ${matchCx + 50} ${match.y - 60}`}
          fill="none"
          stroke="#b9a6ff"
          strokeWidth="1.6"
          strokeDasharray="3 4"
        />
        <path
          d={`M${matchCx + 6} ${match.y + CARD_H} C ${matchCx + 16} ${match.y + CARD_H + 40}, ${matchCx + 40} ${match.y + CARD_H + 58}, ${matchCx + 58} ${match.y + CARD_H + 60}`}
          fill="none"
          stroke="#ffc3dc"
          strokeWidth="1.6"
          strokeDasharray="3 4"
        />
      </g>

      {/* floating extracted-data pills (phone + email) — sit fully outside
          the browser frame (above/below it) so they read as data being
          "pulled out" of the matched card rather than overlapping the
          browser's own title bar. */}
      <g transform="translate(244 24)">
        <rect width="96" height="30" rx="15" fill="#ffffff" stroke="#e3ddff" strokeWidth="1.2" />
        <circle cx="18" cy="15" r="9" fill="#eaf4ff" />
        <path
          d="M14 10.5c0-.8.6-1.4 1.4-1.4h1.4c.6 0 1.1.4 1.3 1l.7 2c.2.5 0 1-.4 1.3l-1 .8c.6 1.3 1.6 2.3 2.9 2.9l.8-1c.3-.4.8-.5 1.3-.4l2 .7c.6.2 1 .7 1 1.3v1.4c0 .8-.6 1.4-1.4 1.4-4.9-.3-8.7-4.1-9-9z"
          fill="none"
          stroke="#4fa8ff"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <rect x="32" y="8" width="52" height="5" rx="2.5" fill="#dbeaff" />
        <rect x="32" y="17" width="36" height="5" rx="2.5" fill="#eef4ff" />
      </g>

      <g transform="translate(250 362)">
        <rect width="96" height="30" rx="15" fill="#ffffff" stroke="#ffd3e6" strokeWidth="1.2" />
        <circle cx="18" cy="15" r="9" fill="#ffeef5" />
        <path d="M11 11h14v8H11z" fill="none" stroke="#ff6fa8" strokeWidth="1.1" />
        <path d="M11 11l7 5 7-5" fill="none" stroke="#ff6fa8" strokeWidth="1.1" strokeLinejoin="round" />
        <rect x="32" y="8" width="52" height="5" rx="2.5" fill="#ffe1ec" />
        <rect x="32" y="17" width="40" height="5" rx="2.5" fill="#fff2f7" />
      </g>

      {/* sparkle accents */}
      <circle cx="330" cy="48" r="3.5" fill="#4fa8ff" />
      <circle cx="360" cy="368" r="3" fill="#ff8a4c" />
      <circle cx="24" cy="220" r="3" fill="#ff6fa8" />
    </svg>
  );
}

export default function ProductShowcase() {
  // "Contact sales team" button opens the sales inquiry popup.
  const [showSales, setShowSales] = useState(false);

  // Step 7 pattern reused: same tilt hook as the Hero's code-card, applied
  // to the framed illustration and the small device mockup.
  const frameTilt = useTilt({ max: 6, scale: 1.01, perspective: 1200 });
  const deviceTilt = useTilt({ max: 8, scale: 1.02, perspective: 1000 });

  return (
    <section className="product-showcase">
      <div className="product-showcase-blob" aria-hidden="true" />
      <div className="product-showcase-grid">
        <Reveal as="div" className="product-showcase-photo-wrap">
          <div
            className="product-showcase-frame tilt-card"
            ref={frameTilt.ref}
            {...frameTilt.handlers}
          >
            <div className="tilt-glare" aria-hidden="true" />
            <ShowcaseIllustration />
          </div>

          <div className="showcase-float-card showcase-float-card--top">
            <span className="showcase-float-icn">
              <StoreIcon />
            </span>
            <div>
              <div className="showcase-float-title">Business found</div>
              <div className="showcase-float-sub">verified business site</div>
            </div>
          </div>

          <div className="showcase-float-card showcase-float-card--bottom">
            <span className="showcase-float-icn showcase-float-icn--pink">
              <EmailIcon />
            </span>
            <div>
              <div className="showcase-float-title">Email extracted</div>
              <div className="showcase-float-sub">info@business.com</div>
            </div>
          </div>
        </Reveal>

        <Reveal as="div" className="product-showcase-copy" delay={0.1}>
          <div className="eyebrow">see it in action</div>
          <h2>Go from industry to inbox-ready leads in minutes</h2>
          <ul className="showcase-checklist">
            {CHECKLIST.map((item) => (
              <li key={item}>
                <span className="check-icn"><CheckIcon /></span>
                {item}
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-primary" onClick={() => setShowSales(true)}>
            Contact sales team <span aria-hidden="true"></span>
          </button>

          <div className="showcase-device">
            <div className="showcase-device-blob" aria-hidden="true" />
            <div
              className="showcase-mockup tilt-card"
              aria-hidden="true"
              ref={deviceTilt.ref}
              {...deviceTilt.handlers}
            >
              <div className="tilt-glare" aria-hidden="true" />
              <div className="showcase-mockup-head">
                <span></span><span></span><span></span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Business Name</th>
                    <th>Website</th>
                    <th>Phone</th>
                    <th>Email</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3].map((row) => (
                    <tr key={row}>
                      <td>Sample Business {row}</td>
                      <td>example{row}.com</td>
                      <td>+1 555 000 000{row}</td>
                      <td>info@example{row}.com</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Reveal>
      </div>
      <SalesContactModal open={showSales} variant="general" onClose={() => setShowSales(false)} />
    </section>
  );
}