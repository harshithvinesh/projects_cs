import { useEffect, useRef } from 'react';
import './LogoLoader.css';
import { WATER_RGB } from '../lib/brand';
import { cssZoom } from '../lib/zoom';

// The KYM intro, told as water:
//   1. a drop falls                         (0–520 ms)
//   2. it hits and floods the whole screen  (520–1150)
//   3. the water gathers back in from every edge and forms K Y M   (1150–1950)
//   4. like a wet dog, KYM shakes itself hard and flings the water off (1950–2750)
//   5. shaking dry, it turns from water blue to white                  (2000–2600)
//   6. the dot lands, then (intro only) the screen closes into the dot and the site shows.
// The liquid look is an SVG "goo" filter (blur + alpha threshold). Everything is drawn in one
// full-screen svg in screen pixels, driven by a single time-based rAF loop, so it plays at the
// same speed on slow phones.
//   default: full-screen intro, calls onDone at the end; click to skip
//   loop:    in-place loading indicator that replays until unmounted

const WATER = WATER_RGB; // blue, shared with the Overview's edit-mode water
// Playback speed: every time below is in "story" ms; real time = story time × PACE.
// 1 = the original ~3.7 s; 1.6 ≈ 5.9 s.
const PACE = 1.6;
const LOOP_MS = 3100;
const STREAMS = 18; // blobs that flow back from the edges to form the letters
const SPRAY = 30; // droplets flung off by the shake

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const easeIn = (t) => t * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => {
  const c = 1.6;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const rgb = (s) => (s.match(/\d+(\.\d+)?/g) || ['241', '240', '236']).slice(0, 3).map(Number);
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;

// Deterministic "random" so every load looks the same and renders are stable.
const rand = (i, salt) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export default function LogoLoader({ onDone, loop = false, label = 'Loading' }) {
  const rootRef = useRef(null);
  const svgRef = useRef(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const root = rootRef.current;
    const svg = svgRef.current;
    const q = (s) => svg.querySelector(s);
    const all = (s) => [...svg.querySelectorAll(s)];
    const blur = q('.kl-blur');
    const liquid = q('.kl-liquid');
    const flood = q('.kl-flood');
    const drop = q('.kl-drop');
    const word = q('.kl-word');
    const letters = all('.kl-letter');
    const streams = all('.kl-stream');
    const spray = all('.kl-spray');
    const dot = q('.kl-dot');
    const words = q('.kl-words');
    const ink = rgb(getComputedStyle(root).color);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Screen layout, recomputed on resize.
    let L = { vw: 1, vh: 1, cx: 0, cy: 0, size: 100, base: 0, left: 0, right: 0, dotX: 0, diag: 1 };
    const targets = []; // points inside the letters the streams flow to

    function layout() {
      const r = root.getBoundingClientRect();
      const z = cssZoom(root);
      const vw = r.width / z;
      const vh = r.height / z;
      const size = Math.min(vw * (loop ? 0.16 : 0.24), loop ? 130 : 210);
      svg.setAttribute('viewBox', `0 0 ${vw.toFixed(0)} ${vh.toFixed(0)}`);
      letters.forEach((l) => l.setAttribute('font-size', size.toFixed(1)));
      const gap = -size * 0.035;
      const widths = letters.map((l) => l.getComputedTextLength());
      const dotGap = size * 0.16;
      const total = widths.reduce((a, b) => a + b, 0) + gap * 2 + dotGap;
      const cy = vh / 2;
      const base = cy + size * 0.36;
      let x = (vw - total) / 2;
      const left = x;
      letters.forEach((l, i) => {
        l.setAttribute('x', x.toFixed(1));
        l.setAttribute('y', base.toFixed(1));
        x += widths[i] + gap;
      });
      L = { vw, vh, cx: vw / 2, cy, size, base, left, right: x, dotX: x + dotGap * 0.55, diag: Math.hypot(vw, vh) };
      targets.length = 0;
      for (let i = 0; i < STREAMS; i += 1) {
        targets.push([left + (x - left) * rand(i, 1), base - size * 0.72 * rand(i, 2)]);
      }
      words.setAttribute('x', L.cx.toFixed(1));
      words.setAttribute('y', (base + size * 0.42).toFixed(1));
    }

    function frame(now, t) {
      const { cx, cy, size, base, left, right, dotX, diag } = L;

      // 1. the drop falls, stretching as it speeds up
      const fall = seg(t, 0, 520);
      drop.setAttribute('cx', cx);
      drop.setAttribute('cy', (-40 + (cy + 40) * easeIn(fall)).toFixed(1));
      drop.setAttribute('rx', t < 520 ? 13 : 0);
      drop.setAttribute('ry', t < 520 ? (16 + 12 * fall).toFixed(1) : 0);

      // 2. impact: the water floods the whole screen … 3. then pulls back into the letters
      const fr = t < 520 ? 0 : t < 1150 ? diag * easeOut(seg(t, 520, 1150)) : diag * (1 - easeInOut(seg(t, 1150, 1800)));
      flood.setAttribute('cx', cx);
      flood.setAttribute('cy', cy);
      flood.setAttribute('r', Math.max(0, fr).toFixed(1));

      // streams: blobs left behind at the edges flow in to the letters
      streams.forEach((el, i) => {
        const p = seg(t, 1150 + i * 18, 1850 + i * 12);
        if (t < 1150 || p >= 1) {
          el.setAttribute('r', 0);
          return;
        }
        const a = rand(i, 3) * Math.PI * 2;
        const sx = cx + Math.cos(a) * (diag * 0.48);
        const sy = cy + Math.sin(a) * (diag * 0.48);
        const [tx, ty] = targets[i];
        const e = easeIn(p);
        el.setAttribute('cx', (sx + (tx - sx) * e).toFixed(1));
        el.setAttribute('cy', (sy + (ty - sy) * e).toFixed(1));
        el.setAttribute('r', (size * (0.16 - 0.08 * p)).toFixed(1));
      });

      // the letters swell up out of the gathering water
      const grow = t < 1150 ? 0 : easeOutBack(seg(t, 1250, 1950));
      // 4. the wet-dog shake: fast side-to-side twist that dies away
      const st = t - 1950;
      let dx = 0;
      let rot = 0;
      let sq = 1;
      if (st > 0) {
        const k = Math.exp(-st / 320);
        dx = Math.sin(st / 24) * size * 0.11 * k;
        rot = Math.sin(st / 24 + 0.9) * 7 * k;
        sq = 1 + Math.sin(st / 12) * 0.04 * k;
      }
      const wc = (left + right) / 2;
      word.setAttribute(
        'transform',
        `translate(${(wc + dx).toFixed(1)} ${base.toFixed(1)}) rotate(${rot.toFixed(2)}) scale(${(grow * sq).toFixed(3)} ${(grow / sq).toFixed(3)}) translate(${(-wc).toFixed(1)} ${(-base).toFixed(1)})`,
      );

      // 5. colour: water blue → white while it shakes dry; edges sharpen as the goo fades
      word.style.fill = mix(WATER, ink, easeOut(seg(t, 2000, 2600)));
      const b = t < 1950 ? Math.max(10, size * 0.06) : Math.max(10, size * 0.06) * (1 - seg(t, 1950, 2450));
      blur.setAttribute('stdDeviation', b.toFixed(2));
      if (b < 0.3) liquid.removeAttribute('filter');
      else liquid.setAttribute('filter', 'url(#kl-goo)');

      // the spray flung off by the shake (mostly sideways, then falling)
      spray.forEach((el, i) => {
        const born = 1980 + i * 14;
        const age = t - born;
        if (age < 0 || age > 900) {
          el.setAttribute('r', 0);
          return;
        }
        const side = i % 2 ? 1 : -1;
        const x0 = left + (right - left) * rand(i, 5);
        const y0 = base - size * 0.7 * rand(i, 6);
        const vx = side * (0.45 + 0.75 * rand(i, 7)) * (size / 160);
        const vy = -(0.1 + 0.45 * rand(i, 8)) * (size / 160);
        el.setAttribute('cx', (x0 + vx * age).toFixed(1));
        el.setAttribute('cy', (y0 + vy * age + 0.0016 * age * age).toFixed(1));
        el.setAttribute('r', ((2.5 + 4 * rand(i, 9)) * (1 - age / 900)).toFixed(2));
      });

      // 6. the dot lands last, with a little bounce
      const df = seg(t, 2550, 2800);
      let dy = -20 + (base - size * 0.06 + 20) * easeIn(df);
      if (t > 2800) dy = base - size * 0.06 - size * 0.1 * Math.abs(Math.sin((t - 2800) / 70)) * Math.exp(-(t - 2800) / 120);
      dot.setAttribute('cx', dotX.toFixed(1));
      dot.setAttribute('cy', dy.toFixed(1));
      dot.setAttribute('r', t < 2550 ? 0 : (size * 0.065).toFixed(1));
      words.style.opacity = easeOut(seg(t, 2500, 2900)).toFixed(2);

      // (intro only) the screen closes into the dot and the site shows through
      if (!loop) {
        const e = seg(t, 3150, 3700);
        root.style.clipPath = e > 0 ? `circle(${(diag * (1 - easeIn(e))).toFixed(1)}px at ${dotX.toFixed(1)}px ${dy.toFixed(1)}px)` : '';
        return e >= 1;
      }
      return false;
    }

    let raf = 0;
    let t0 = 0;
    let cancelled = false;
    function tick(now) {
      if (!t0) t0 = now;
      let t = (now - t0) / PACE;
      if (loop) t %= LOOP_MS;
      if (frame(now, t)) {
        done.current?.();
        return;
      }
      raf = requestAnimationFrame(tick);
    }

    function stillFrame() {
      // reduced motion: just the finished mark
      liquid.removeAttribute('filter');
      word.removeAttribute('transform');
      word.style.fill = mix(ink, ink, 1);
      [flood, ...streams, ...spray].forEach((el) => el.setAttribute('r', 0));
      drop.setAttribute('rx', 0);
      dot.setAttribute('cx', L.dotX);
      dot.setAttribute('cy', L.base - L.size * 0.06);
      dot.setAttribute('r', L.size * 0.065);
      words.style.opacity = 1;
    }

    const onResize = () => {
      layout();
      if (reduce) stillFrame();
    };

    // Letters are measured in Anek Latin, so wait for it (at most 0.8 s).
    Promise.race([document.fonts?.load('600 160px "Anek Latin"'), new Promise((r) => setTimeout(r, 800))])
      .catch(() => {})
      .then(() => {
        if (cancelled) return;
        layout();
        if (reduce) stillFrame();
        else raf = requestAnimationFrame(tick);
      });
    window.addEventListener('resize', onResize);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [loop]);

  return (
    <div
      ref={rootRef}
      className={`kl ${loop ? 'kl--loop' : ''}`}
      role={loop ? 'status' : 'presentation'}
      aria-label={loop ? label : undefined}
      onClick={loop ? undefined : () => done.current?.()}
    >
      <svg ref={svgRef} className="kl__svg" aria-hidden="true">
        <defs>
          <filter id="kl-goo" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur className="kl-blur" in="SourceGraphic" stdDeviation="12" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -11" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
        <g className="kl-liquid" filter="url(#kl-goo)">
          <circle className="kl-flood kl-water" r="0" />
          {Array.from({ length: STREAMS }, (_, i) => (
            <circle key={i} className="kl-stream kl-water" r="0" />
          ))}
          <g className="kl-word" transform="scale(0)">
            {['K', 'Y', 'M'].map((letter) => (
              <text key={letter} className="kl-letter">
                {letter}
              </text>
            ))}
          </g>
          <ellipse className="kl-drop kl-water" rx="0" ry="0" />
        </g>
        {Array.from({ length: SPRAY }, (_, i) => (
          <circle key={i} className="kl-spray kl-water" r="0" />
        ))}
        <circle className="kl-dot" r="0" />
        <text className="kl-words" textAnchor="middle" style={{ opacity: 0 }}>
          KNOW · YOUR · MONEY
        </text>
      </svg>
    </div>
  );
}
