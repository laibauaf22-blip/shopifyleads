import React, { useEffect, useRef } from 'react';

// 3D starfield: many small stars orbiting one bright central star, drawn on a
// <canvas> with simple perspective projection (no extra dependency).
// Purely decorative: pointer-events none, translucent (see .blog-star-orbit in
// pages/blog.css) so any text above it stays readable. Pauses when it is off
// screen / tab hidden, and shows a still frame for prefers-reduced-motion.
const STAR_COUNT = 120;
const COLORS = ['255,255,255', '214,200,255', '185,166,255', '160,210,255', '255,190,225'];

function makeStars() {
  return Array.from({ length: STAR_COUNT }, () => {
    const r = 0.16 + Math.pow(Math.random(), 0.85) * 0.86; // orbit radius (0..1)
    return {
      r,
      a: Math.random() * Math.PI * 2, // current angle on its orbit
      speed: (0.16 + Math.random() * 0.22) / (0.35 + r), // inner stars orbit faster
      tilt: (Math.random() - 0.5) * 1.1, // each orbit leans a different way
      lift: (Math.random() - 0.5) * 0.12, // thickness above/below the orbit plane
      size: 0.7 + Math.random() * 1.9,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      tw: Math.random() * Math.PI * 2, // twinkle phase
    };
  });
}

export default function StarOrbit({ className = 'blog-star-orbit' }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stars = makeStars();
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;
    let time = 0;
    let onScreen = true;

    const resize = () => {
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const VIEW_TILT = 1.05; // how far the whole system leans toward the viewer
    const FOV = 2.6;
    const cosV = Math.cos(VIEW_TILT);
    const sinV = Math.sin(VIEW_TILT);

    // orbit-plane point -> screen point (+ depth 0..1, 1 = nearest)
    const project = (x, y, z, R, cx, cy, spin) => {
      const cs = Math.cos(spin);
      const sn = Math.sin(spin);
      const x1 = x * cs - z * sn; // slow spin of the whole system
      const z1 = x * sn + z * cs;
      const y2 = y * cosV - z1 * sinV; // lean toward the viewer
      const z2 = y * sinV + z1 * cosV;
      const s = FOV / (FOV + z2);
      return { px: cx + x1 * R * s, py: cy + y2 * R * s, s, depth: (1 - z2) / 2 };
    };

    const sparkle = (cx, cy, size, alpha) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const ang = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? size : size * 0.22;
        ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const R = Math.min(w, h) * 0.62;
      const spin = time * 0.12;

      // faint orbit rings for depth
      ctx.lineWidth = 1;
      [0.32, 0.58, 0.88].forEach((rr, i) => {
        ctx.strokeStyle = `rgba(185,166,255,${0.1 - i * 0.02})`;
        ctx.beginPath();
        for (let k = 0; k <= 72; k += 1) {
          const a = (k / 72) * Math.PI * 2;
          const p = project(Math.cos(a) * rr, 0, Math.sin(a) * rr, R, cx, cy, spin);
          if (k === 0) ctx.moveTo(p.px, p.py);
          else ctx.lineTo(p.px, p.py);
        }
        ctx.stroke();
      });

      // central star: soft glow + sparkle, gently pulsing
      const pulse = 0.85 + 0.15 * Math.sin(time * 1.6);
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.34);
      glow.addColorStop(0, `rgba(255,255,255,${0.9 * pulse})`);
      glow.addColorStop(0.18, `rgba(214,200,255,${0.55 * pulse})`);
      glow.addColorStop(0.5, 'rgba(109,74,255,0.18)');
      glow.addColorStop(1, 'rgba(109,74,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.34, 0, Math.PI * 2);
      ctx.fill();
      sparkle(cx, cy, 15 * pulse, 0.95);

      // orbiting stars (far ones first so near ones draw on top)
      const pts = stars.map((st) => {
        const ox = Math.cos(st.a) * st.r;
        const oz = Math.sin(st.a) * st.r;
        const x = ox * Math.cos(st.tilt) - st.lift * Math.sin(st.tilt);
        const y = ox * Math.sin(st.tilt) + st.lift * Math.cos(st.tilt);
        return { st, p: project(x, y, oz, R, cx, cy, spin) };
      });
      pts.sort((a, b) => a.p.depth - b.p.depth);
      pts.forEach(({ st, p }) => {
        const twinkle = 0.75 + 0.25 * Math.sin(time * 2 + st.tw);
        const alpha = (0.2 + 0.7 * p.depth) * twinkle;
        const rad = st.size * (0.55 + p.s * 0.6);
        ctx.fillStyle = `rgba(${st.color},${alpha})`;
        ctx.beginPath();
        ctx.arc(p.px, p.py, rad, 0, Math.PI * 2);
        ctx.fill();
        if (st.size > 2.1 && p.depth > 0.5) sparkle(p.px, p.py, rad * 2.6, alpha * 0.6);
      });
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (!onScreen || document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      time += dt;
      stars.forEach((st) => {
        st.a += st.speed * dt;
      });
      draw();
    };

    resize();
    draw();
    const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { resize(); draw(); }) : null;
    if (ro) ro.observe(canvas.parentElement);
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; });
      io.observe(canvas);
    }
    if (!reduce) raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      if (io) io.disconnect();
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}