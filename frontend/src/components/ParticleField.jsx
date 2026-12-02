import { useEffect, useRef } from 'react';
import { SHAPES } from './particleShapes';

// Dots that settle into a shape and morph to the next one when `shape` (an index into SHAPES) changes.
// Plain 2D canvas: no library. Pauses when off-screen or in a hidden tab; static for reduced motion.

function sampleShape(kind, w, h, n) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  const s = Math.min(w, h);
  const cx = w / 2;
  const cy = h / 2;

  if (kind === 'rupee') {
    g.font = `italic ${Math.round(s * 0.92)}px "Instrument Serif", Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('₹', cx, cy + s * 0.05);
  } else if (kind === 'bars') {
    const heights = [0.42, 0.6, 0.48, 0.78, 0.64, 0.95];
    const bw = s * 0.085;
    const gap = s * 0.055;
    const total = heights.length * bw + (heights.length - 1) * gap;
    heights.forEach((v, i) => {
      const bh = v * s * 0.72;
      const x = cx - total / 2 + i * (bw + gap);
      g.beginPath();
      if (g.roundRect) g.roundRect(x, cy + s * 0.36 - bh, bw, bh, bw / 2);
      else g.rect(x, cy + s * 0.36 - bh, bw, bh);
      g.fill();
    });
  } else if (kind === 'curve') {
    g.lineWidth = s * 0.05;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i <= 48; i += 1) {
      const t = i / 48;
      const x = cx - s * 0.62 + t * s * 1.24;
      const y = cy + s * 0.3 - t * t * s * 0.58 + Math.sin(t * 10) * s * 0.035;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
  } else {
    g.lineWidth = s * 0.12;
    [
      [0, 1.95],
      [2.1, 3.55],
      [3.7, 4.85],
      [5.0, 6.13],
    ].forEach(([a, b]) => {
      g.beginPath();
      g.arc(cx, cy, s * 0.35, a - Math.PI / 2, b - Math.PI / 2);
      g.stroke();
    });
  }

  const data = g.getImageData(0, 0, w, h).data;
  const step = 2;
  const pts = [];
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) if (data[(y * w + x) * 4 + 3] > 128) pts.push(x, y);
  }
  const count = pts.length / 2;
  const out = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 1) {
    const k = count ? ((Math.random() * count) | 0) * 2 : -1;
    out[i * 2] = (k >= 0 ? pts[k] : cx) + Math.random() * step;
    out[i * 2 + 1] = (k >= 0 ? pts[k + 1] : cy) + Math.random() * step;
  }
  return out;
}

export default function ParticleField({ shape = 0, className = '' }) {
  const canvasRef = useRef(null);
  const shapeRef = useRef(shape);
  const apiRef = useRef(null);

  useEffect(() => {
    shapeRef.current = shape;
    apiRef.current?.retarget();
  }, [shape]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const color = getComputedStyle(canvas).color || '#f1f0ec';
    let W = 0;
    let H = 0;
    let dpr = 1;
    let N = 0;
    let SHAPED = 0; // the first SHAPED particles form the shape; the rest are drifting dust
    let pos = new Float32Array(0);
    let tgt = new Float32Array(0);
    let meta = new Float32Array(0); // ease, phase, alpha, size per particle
    let cache = [];
    let box = { x: 0, y: 0 };
    let raf = 0;
    let running = false;
    let visible = true;
    const mouse = { x: -9999, y: -9999 };
    let fontsReady = false;

    function layout() {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const wide = W > 760;
      const nextN = wide ? 2000 : 900;
      if (nextN !== N) {
        N = nextN;
        SHAPED = Math.round(N * 0.78);
        pos = new Float32Array(N * 2);
        meta = new Float32Array(N * 4);
        for (let i = 0; i < N; i += 1) {
          pos[i * 2] = Math.random() * W;
          pos[i * 2 + 1] = Math.random() * H;
          meta[i * 4] = 0.018 + Math.random() * 0.045;
          meta[i * 4 + 1] = Math.random() * Math.PI * 2;
          meta[i * 4 + 2] = i < SHAPED ? 0.45 + Math.random() * 0.5 : 0.12 + Math.random() * 0.3;
          meta[i * 4 + 3] = Math.random() < 0.12 ? 1.8 : 1.1;
        }
      }
      // The shape sits on the right on wide screens, centred on phones.
      // Upper right, above the "every rupee." lines, so the shape and the big type don't fight.
      const bw = wide ? Math.min(W * 0.46, 640) : W * 0.9;
      const bh = wide ? Math.min(H * 0.5, 460) : H * 0.42;
      box = { x: wide ? W - bw - W * 0.03 : (W - bw) / 2, y: wide ? H * 0.12 : H * 0.3 };
      cache = SHAPES.map((k) => sampleShape(k, Math.round(bw), Math.round(bh), SHAPED));
      tgt = new Float32Array(N * 2);
      retarget();
    }

    function retarget() {
      if (!cache.length) return;
      const shapeTargets = cache[shapeRef.current % cache.length];
      for (let i = 0; i < N; i += 1) {
        if (i < SHAPED) {
          tgt[i * 2] = box.x + shapeTargets[i * 2];
          tgt[i * 2 + 1] = box.y + shapeTargets[i * 2 + 1];
        } else {
          tgt[i * 2] = Math.random() * W;
          tgt[i * 2 + 1] = Math.random() * H;
        }
      }
      if (reduce) {
        pos.set(tgt);
        draw(0);
      }
    }

    let last = 0;
    function draw(time) {
      // Time-based easing: the shape forms in the same time at 120 fps or on a slow phone at 10 fps.
      const frames = last ? Math.min(time - last, 1000) / 16.7 : 1;
      last = time;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = color;
      for (let i = 0; i < N; i += 1) {
        const m = i * 4;
        let x = pos[i * 2];
        let y = pos[i * 2 + 1];
        if (!reduce) {
          const ease = 1 - Math.pow(1 - meta[m], frames);
          x += (tgt[i * 2] - x) * ease;
          y += (tgt[i * 2 + 1] - y) * ease;
          if (i >= SHAPED) {
            // dust drifts slowly and wraps around
            tgt[i * 2] += 0.08 * frames;
            if (tgt[i * 2] > W) {
              tgt[i * 2] = 0;
              x = 0;
            }
          }
          const dx = x - mouse.x;
          const dy = y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 8100) {
            const f = (1 - Math.sqrt(d2) / 90) * 6;
            const d = Math.sqrt(d2) || 1;
            x += (dx / d) * f;
            y += (dy / d) * f;
          }
          pos[i * 2] = x;
          pos[i * 2 + 1] = y;
        }
        const jitter = reduce ? 0 : Math.sin(time * 0.0012 + meta[m + 1]) * 0.6;
        ctx.globalAlpha = meta[m + 2];
        const size = meta[m + 3];
        ctx.fillRect(x + jitter, y - jitter, size, size);
      }
      ctx.globalAlpha = 1;
    }

    function loop(time) {
      draw(time);
      raf = requestAnimationFrame(loop);
    }
    function start() {
      if (reduce || running || !visible || document.hidden || !fontsReady) return;
      running = true;
      raf = requestAnimationFrame(loop);
    }
    function stop() {
      running = false;
      last = 0;
      cancelAnimationFrame(raf);
    }

    apiRef.current = { retarget };

    const ro = new ResizeObserver(() => {
      if (fontsReady) layout();
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(canvas);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    const onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    // The ₹ is drawn with Instrument Serif, so wait for it (or give up after 1.5 s and use a fallback serif).
    let cancelled = false;
    Promise.race([document.fonts?.load('italic 100px "Instrument Serif"'), new Promise((r) => setTimeout(r, 1500))])
      .catch(() => {})
      .then(() => {
        if (cancelled) return;
        fontsReady = true;
        layout();
        start();
      });

    return () => {
      cancelled = true;
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      apiRef.current = null;
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
