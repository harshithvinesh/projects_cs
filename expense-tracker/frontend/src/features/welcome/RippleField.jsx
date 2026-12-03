import { useEffect, useRef } from 'react';

// A dark water surface. Every so often a "rupee" drops in (a made-up transaction label appears)
// and sends out rings, drawn as flat ellipses so the surface reads as seen from an angle.
// Click to drop your own; moving the pointer leaves a faint trail.
// Time-based, pauses off-screen or in a hidden tab, and is a still picture for reduced motion.
const EVENTS = [
  '+₹3,000 · Meera S.',
  '−₹349 · Chai & samosa',
  '−₹18,000 · Rent',
  '+₹1,500 · Session',
  '−₹299 · Recharge',
  '−₹1,899 · Backpack',
  '+₹6,500 · Kavya R.',
  '−₹240 · Auto',
  '−₹300 · TDS',
  '+₹2,000 · Arjun P.',
];
const FALL_MS = 420;
const LIFE_MS = 3600;
const RINGS = [0, 200, 420];

export default function RippleField({ className = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas.parentElement;
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const color = getComputedStyle(canvas).color || '#f1f0ec';
    const mono = '500 11px "JetBrains Mono", ui-monospace, monospace';
    let W = 0;
    let H = 0;
    let raf = 0;
    let running = false;
    let visible = true;
    let nextAuto = 0;
    let lastTrail = 0;
    let eventIndex = 0;
    const drops = []; // falling, not landed yet
    const ripples = []; // landed: { x, y, t0, label, strength }

    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduce) drawStill();
    }

    // Somewhere around the edges, so the headline in the middle stays calm.
    function randomSpot() {
      for (let k = 0; k < 12; k += 1) {
        const x = 0.06 + Math.random() * 0.88;
        const y = 0.2 + Math.random() * 0.68;
        if (Math.abs(x - 0.5) > 0.26 || Math.abs(y - 0.48) > 0.22) return [x * W, y * H];
      }
      return [W * 0.85, H * 0.7];
    }

    // On phones the text fills the width, so no labels and fainter rings there.
    const narrow = () => W < 700;
    function drop(x, y, label, now) {
      drops.push({ x, y, label: narrow() ? null : label, t0: now });
    }

    function ring(cx, cy, r, alpha) {
      if (r <= 0 || alpha <= 0) return;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    function draw(now) {
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 1;
      const speed = Math.max(W, 600) / 9000; // px per ms: rings reach ~40% of the width

      for (let i = drops.length - 1; i >= 0; i -= 1) {
        const d = drops[i];
        const t = (now - d.t0) / FALL_MS;
        if (t >= 1) {
          ripples.push({ x: d.x, y: d.y, t0: now, label: d.label, strength: 1 });
          drops.splice(i, 1);
          continue;
        }
        const y = d.y - 160 * (1 - t * t); // accelerates as it falls
        ctx.globalAlpha = 0.25 + 0.75 * t;
        ctx.beginPath();
        ctx.arc(d.x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        const age = now - rp.t0;
        if (age > LIFE_MS) {
          ripples.splice(i, 1);
          continue;
        }
        const fade = Math.pow(1 - age / LIFE_MS, 1.6) * (narrow() ? 0.45 : 0.75) * rp.strength;
        for (const delay of RINGS) ring(rp.x, rp.y, (age - delay) * speed * (1 - delay / 2000), fade * (1 - delay / 900));
        if (rp.label) {
          const inA = Math.min(1, age / 300);
          const outA = age > 2300 ? Math.max(0, 1 - (age - 2300) / 700) : 1;
          ctx.globalAlpha = 0.85 * inA * outA;
          ctx.font = mono;
          ctx.fillText(rp.label.toUpperCase(), rp.x + 14, rp.y - 12 - age * 0.004);
        }
      }
      ctx.globalAlpha = 1;
    }

    function loop(now) {
      if (now > nextAuto) {
        const [x, y] = randomSpot();
        drop(x, y, EVENTS[eventIndex % EVENTS.length], now);
        eventIndex += 1;
        nextAuto = now + 1100 + Math.random() * 700;
      }
      draw(now);
      raf = requestAnimationFrame(loop);
    }

    function drawStill() {
      ripples.length = 0;
      const spots = [
        [0.14, 0.32, 0],
        [0.84, 0.28, 1],
        [0.88, 0.74, 2],
        [0.12, 0.78, 3],
      ];
      const fake = 1000; // "now" for the still frame
      spots.forEach(([x, y, k]) =>
        ripples.push({ x: x * W, y: y * H, t0: fake - 900 - k * 250, label: narrow() ? null : EVENTS[k], strength: 1 }),
      );
      draw(fake);
    }

    function start() {
      if (reduce || running || !visible || document.hidden) return;
      running = true;
      nextAuto = 0;
      raf = requestAnimationFrame(loop);
    }
    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    const toLocal = (e) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const onDown = (e) => {
      if (reduce || e.target.closest('a, button')) return;
      const [x, y] = toLocal(e);
      drop(x, y, null, performance.now());
    };
    const onMove = (e) => {
      if (reduce || e.pointerType !== 'mouse') return;
      const now = performance.now();
      if (now - lastTrail < 140) return;
      lastTrail = now;
      const [x, y] = toLocal(e);
      ripples.push({ x, y, t0: now, label: null, strength: 0.28 });
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(canvas);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    host.addEventListener('pointerdown', onDown);
    host.addEventListener('pointermove', onMove);
    resize();
    start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
