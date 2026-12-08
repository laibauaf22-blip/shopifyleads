// Shared page-level Framer Motion variants. Fade + slide-up + slight scale
// on enter, mirrored fade + slide-down + slight scale on exit — used by
// every top-level route page (LandingPage, LeadsPage) so navigation in
// either direction feels like one consistent transition, not two
// different animations.
export const pageVariants = {
  initial: { opacity: 0, y: 24, scale: 0.98 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
  },
  exit: {
    opacity: 0,
    y: -16,
    scale: 0.98,
    transition: { duration: 0.3, ease: [0.4, 0, 1, 1] },
  },
};

export const pageMotionProps = {
  variants: pageVariants,
  initial: 'initial',
  animate: 'animate',
  exit: 'exit',
};