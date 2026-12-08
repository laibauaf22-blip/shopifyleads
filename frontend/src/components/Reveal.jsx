import React from 'react';
import { motion } from 'framer-motion';

// Step 8 — Scroll Animations (Polish).
// Generic fade-up-on-scroll wrapper built on framer-motion's whileInView,
// so WhyChooseUs / HowItWorks / StatsBar / Faq can all reveal the same way
// without repeating variant objects everywhere.
//
// Usage:
//   <Reveal><h2>Title</h2></Reveal>
//   <Reveal as="li" delay={0.1}>...</Reveal>
//
// `once` defaults to true (reveal plays once per element, doesn't replay
// every time you scroll past it — matches typical SaaS-site polish).
export default function Reveal({
  children,
  as = 'div',
  delay = 0,
  duration = 0.55,
  y = 28,
  once = true,
  amount = 0.2,
  className,
  ...rest
}) {
  const Component = motion[as] || motion.div;

  return (
    <Component
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once, amount }}
      variants={{
        hidden: { opacity: 0, y },
        visible: { opacity: 1, y: 0 },
      }}
      transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
      {...rest}
    >
      {children}
    </Component>
  );
}