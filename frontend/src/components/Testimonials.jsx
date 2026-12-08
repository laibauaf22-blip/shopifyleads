import React, { useMemo } from 'react';
import Reveal from './Reveal.jsx';

// Step 14 — Customer reviews / testimonials strip.
// Sample copy below — swap these for real customer quotes once you have
// them (keep the same {name, role, quote} shape). Each card gets a plain
// initials avatar (no photo needed) colored from the same brand gradient
// used everywhere else on the site, so it stays on-theme even without
// real headshots.
const REVIEWS = [
  {
    name: 'Amelia Ross',
    role: 'Growth lead, outreach agency',
    quote:
      "We used to spend a full day building a prospect list by hand. Now it's an industry, a country, and a coffee break.",
  },
  {
    name: 'Daniyal Farooq',
    role: 'Founder, cold-email studio',
    quote:
      'The export drops straight into our CRM format. No cleanup, no duplicate businesses — just a usable list every time.',
  },
  {
    name: 'Priya Nandakumar',
    role: 'Freelance lead gen consultant',
    quote:
      "I bill by the list, so speed matters. This tool gets me verified contacts faster than any scraper I've paid for.",
  },
  {
    name: 'Marcus Webb',
    role: 'Sales ops, ecommerce SaaS',
    quote:
      'Filtering by town instead of just country is the part nobody else offers. It cut our irrelevant leads way down.',
  },
  {
    name: 'Sofia Bianchi',
    role: 'Agency owner',
    quote:
      'Free account, no card, just results. I sent the link to two clients and they were both generating leads in minutes.',
  },
  {
    name: 'Tariq Zaman',
    role: 'BDR team lead',
    quote:
      'Our reps used to guess which listings were even real, active businesses. Having the website and contact details in one list fixed that overnight.',
  },
];

function initials(name) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function Star() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l2.9 6.6L22 9.3l-5.2 4.8L18.2 21 12 17.3 5.8 21l1.4-6.9L2 9.3l7.1-.7L12 2z" />
    </svg>
  );
}

function ReviewCard({ review }) {
  return (
    <div className="testimonial-card">
      <div className="testimonial-stars" aria-label="5 out of 5 stars">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} />
        ))}
      </div>
      <p className="testimonial-quote">&ldquo;{review.quote}&rdquo;</p>
      <div className="testimonial-person">
        <span className="testimonial-avatar" aria-hidden="true">{initials(review.name)}</span>
        <div>
          <div className="testimonial-name">{review.name}</div>
          <div className="testimonial-role">{review.role}</div>
        </div>
      </div>
    </div>
  );
}

export default function Testimonials() {
  // Doubled list, back to back — the CSS animation slides the whole track
  // left by exactly half its width, so the moment the first copy scrolls
  // fully offscreen the second copy is sitting in the exact same spot the
  // first one started in. That's what makes the loop seamless instead of
  // snapping back to the start.
  const track = useMemo(() => [...REVIEWS, ...REVIEWS], []);

  return (
    <section id="testimonials" className="testimonials-section">
      <div className="wrap">
        <Reveal as="div" className="section-head">
          <div className="eyebrow">Wall of love</div>
          <h2>Trusted by outreach &amp; agency teams</h2>
          <p>A few words from people who generate their prospect lists here every week.</p>
        </Reveal>
      </div>

      {/* Auto-scrolling marquee — hover (or focus, for keyboard users
          tabbing through the links inside) pauses it so nobody has to
          chase a moving quote to finish reading it. */}
      <div className="testimonial-marquee">
        <div className="testimonial-track">
          {track.map((review, i) => (
            <ReviewCard review={review} key={`${review.name}-${i}`} />
          ))}
        </div>
      </div>
    </section>
  );
}