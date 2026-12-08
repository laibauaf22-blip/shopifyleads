import React from 'react';
import { motion } from 'framer-motion';
import Reveal from './Reveal.jsx';
import { useLocation, useNavigate } from 'react-router-dom';
import { scrollToSection } from '../utils/scrollToSection.js';

// Step 13 — heading/paragraph in the bottom CTA get their own staggered
// entrance (independent of Reveal's whole-card animation on the banner
// itself) so the "Ready to find your next 100 business leads?" copy has a
// bit of motion of its own instead of just riding in with the card.
const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
};

// Step 8 — Bottom CTA gradient banner.
// Full-width rounded card in the brand gradient, placed directly above the
// footer. Reuses the existing "Generate leads" nav flow (same flash overlay
// as every other CTA on the site) instead of a plain <Link>.
export default function CtaBanner() {
  // The button scrolls to the industries grid on the homepage (or jumps there
  // from any other route; LandingPage picks up the #industries hash).
  const location = useLocation();
  const navigate = useNavigate();
  const goToIndustries = () => {
    if (location.pathname === '/') scrollToSection('industries');
    else navigate('/#industries');
  };

  return (
    <section id="cta" className="cta-banner-section">
      <div className="wrap">
        <Reveal as="div" className="cta-banner">
          <span className="cta-banner-shape cta-banner-shape-1" aria-hidden="true" />
          <span className="cta-banner-shape cta-banner-shape-2" aria-hidden="true" />
          <div className="cta-banner-content">
            <motion.h2
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.6 }}
            >
              Ready to find your next 100 business leads?
            </motion.h2>
            <motion.p
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.6 }}
              transition={{ delay: 0.1 }}
            >
              Choose your industry and a country, and we'll collect business names, websites, phone
              numbers, and emails in minutes. Free signup required.
            </motion.p>
            <motion.button
              type="button"
              className="btn cta-banner-btn"
              onClick={goToIndustries}
              variants={fadeUp}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.6 }}
              transition={{ delay: 0.2 }}
            >
              Choose your industry
            </motion.button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}