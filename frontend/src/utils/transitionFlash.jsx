import React, { createContext, useCallback, useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';

// Step 6 — "Generate Leads" button click flow.
//
// Sequence on click:
//   1. Branded flash overlay fades/scales in over the current page
//      (covers the moment the old page's Framer Motion exit animation and
//      the new page's enter animation swap underneath it).
//   2. navigate() fires once the flash has fully covered the screen.
//   3. Flash fades back out, revealing the new route (whose own
//      pageMotionProps enter animation is already running by then).
//
// Lives at the App level (sibling to <Routes>, not inside either page) so
// it survives LandingPage/LeadsPage mounting+unmounting and isn't cut off
// mid-animation by the route swap it's there to smooth over.
const FLASH_IN_MS = 260; // time before we actually call navigate()
const FLASH_OUT_MS = 220; // how long the flash lingers after navigating

const TransitionFlashContext = createContext(null);

export function TransitionFlashProvider({ children }) {
  const navigate = useNavigate();
  const [flashing, setFlashing] = useState(false);

  const goTo = useCallback(
    (path, state) => {
      if (flashing) return; // ignore double-clicks mid-transition
      setFlashing(true);
      window.setTimeout(() => {
        navigate(path, state ? { state } : undefined);
        window.setTimeout(() => setFlashing(false), FLASH_OUT_MS);
      }, FLASH_IN_MS);
    },
    [flashing, navigate]
  );

  return (
    <TransitionFlashContext.Provider value={goTo}>
      {children}
      <AnimatePresence>
        {flashing && (
          <motion.div
            className="route-flash"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <motion.div
              className="route-flash-mark"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <img src="/logo.png" alt="" width="43" height="34" style={{ width: 'auto', height: 34, objectFit: 'contain' }} />
              <span className="route-flash-spinner" aria-hidden="true" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </TransitionFlashContext.Provider>
  );
}

// Every "Generate Leads" CTA (Header pill, Hero button, HowItWorks button,
// etc.) calls this instead of rendering a plain <Link to="/generate">, so
// they all share the same branded flash + navigate sequence.
//
// Optional `source` ('google' | 'shopify_catalog') is passed through as
// router state so the /generate page can pre-select the matching tab on
// SearchForm — e.g. the bottom CTA banner wants to land on "Search by
// Shopify Catalog" specifically instead of the default Google tab. Callers
// that don't care (Header, Hero, HowItWorks, etc.) just omit it and get the
// existing default behaviour.
export function useGenerateLeadsNav(source) {
  const goTo = useContext(TransitionFlashContext);
  if (!goTo) {
    throw new Error('useGenerateLeadsNav must be used inside <TransitionFlashProvider>');
  }
  return useCallback(() => goTo('/generate', source ? { source } : undefined), [goTo, source]);
}