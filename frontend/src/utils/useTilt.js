import { useCallback, useRef } from 'react';

// Lightweight CSS-based 3D tilt effect (Step 7 — Option A).
// No extra dependency (e.g. react-parallax-tilt) needed: plain mousemove
// math + inline transform. Attach the returned handlers/ref to any card.
//
// Usage:
//   const tilt = useTilt();
//   <div ref={tilt.ref} {...tilt.handlers} className="tilt-card"> ... </div>
//
// `lift` (px) lets a card keep its existing hover "lift" (translateY) while
// still tilting — pass the same value you used in CSS `:hover { transform }`
// so the two don't fight each other (JS inline style always wins over CSS).
export function useTilt({ max = 10, scale = 1.02, perspective = 1000, lift = 0 } = {}) {
  const ref = useRef(null);
  const isFine = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(pointer: fine)').matches
    : true;

  const onMouseMove = useCallback(
    (e) => {
      const el = ref.current;
      if (!el || !isFine) return;
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      const rotateY = px * max * 2;
      const rotateX = -py * max * 2;
      el.style.transform =
        `perspective(${perspective}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) ` +
        `translateY(${-lift}px) scale3d(${scale}, ${scale}, ${scale})`;
      el.style.setProperty('--tilt-glare-x', `${px * 100 + 50}%`);
      el.style.setProperty('--tilt-glare-y', `${py * 100 + 50}%`);
      el.style.setProperty('--tilt-glare-o', '1');
    },
    [max, scale, perspective, lift, isFine]
  );

  const onMouseLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = `perspective(${perspective}px) rotateX(0deg) rotateY(0deg) translateY(0px) scale3d(1, 1, 1)`;
    el.style.setProperty('--tilt-glare-o', '0');
  }, [perspective]);

  return { ref, handlers: { onMouseMove, onMouseLeave } };
}