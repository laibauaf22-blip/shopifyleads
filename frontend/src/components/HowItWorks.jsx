import React from 'react';
import { motion } from 'framer-motion';
import { useGenerateLeadsNav } from '../utils/transitionFlash.jsx';
import Reveal from './Reveal.jsx';

const STEPS = [
  {
    n: 1,
    title: 'Search',
    desc: 'Pick an industry, choose a country and town or ZIP codes, and start your search.',
    color: 'teal',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-4.3-4.3" />
      </svg>
    ),
  },
  {
    n: 2,
    title: 'We Fetch',
    desc: 'Our tool scans matching businesses and collects their contact details.',
    color: 'coral',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
      </svg>
    ),
  },
  {
    n: 3,
    title: 'Download',
    desc: 'Get your leads in Excel format instantly.',
    color: 'violet',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
      </svg>
    ),
  },
];

// Orchestrated as one sequence, not three separate animations: the row's
// staggerChildren fires its children (step, connector, step, connector,
// step — same order they sit in the DOM) one after another, so it plays
// like the path is being traced left to right — circle lands, line draws
// to the next one, next circle lands. That mirrors what this section
// actually says (a real 3-step sequence), instead of just fading in.
const rowVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.28, delayChildren: 0.05 },
  },
};

const stepVariants = {
  hidden: { opacity: 0, y: 22, scale: 0.72 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring', stiffness: 260, damping: 18 },
  },
};

const numVariants = {
  hidden: { opacity: 0, scale: 0 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { type: 'spring', stiffness: 420, damping: 15, delay: 0.14 },
  },
};

const dashVariants = {
  hidden: { scaleX: 0 },
  visible: {
    scaleX: 1,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function HowItWorks() {
  const goToGenerate = useGenerateLeadsNav();

  return (
    <section id="how-it-works" className="how-it-works">
      <div className="wrap">
        <Reveal as="div" className="section-head">
          <div className="eyebrow" style={{ justifyContent: 'center' }}>how it works</div>
          <h2>Get leads in 3 simple steps</h2>
          <p>From search to leads in moments.</p>
        </Reveal>

        <motion.div
          className="steps-row"
          variants={rowVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.35 }}
        >
          {STEPS.map((s, idx) => (
            <React.Fragment key={s.n}>
              <motion.div className="step-item" variants={stepVariants}>
                <div className="step-circle-wrap">
                  <motion.div
                    className={`step-circle step-circle-${s.color}`}
                    whileHover={{ scale: 1.08, y: -4 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 16 }}
                  >
                    {s.icon}
                  </motion.div>
                  <motion.div className="step-num" variants={numVariants}>
                    {s.n}
                  </motion.div>
                </div>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </motion.div>
              {idx < STEPS.length - 1 && (
                <motion.div className="step-dashed" variants={dashVariants} aria-hidden="true" />
              )}
            </React.Fragment>
          ))}
        </motion.div>

        <Reveal as="div" className="how-cta" delay={0.2}>
        </Reveal>
      </div>
    </section>
  );
}