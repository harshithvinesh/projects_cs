import { useEffect, useRef } from 'react';
import './LogoLoader.css';

// The KYM intro, told as water:
//   a drop falls → splashes into a puddle → the liquid pulls itself up into K Y M →
//   the letters jiggle and shake the water off as it drains → they turn from water to ink →
//   the dot lands last → (intro only) the screen drains away from the top to show the page.
// The liquid look is an SVG "goo" filter (blur + alpha threshold). Driven by one time-based
// rAF loop so it plays at the same speed on fast and slow phones.
//   default: full-screen intro, calls onDone at the end; click to skip
//   loop:    in-place loading indicator that replays until unmounted

const W = 640;
const H = 320;
const BASE = 214; // letter baseline
const SIZE = 172;
const WATER = [127, 151, 168]; // blue-grey "water" the letters are made of before they set
const LOOP_MS = 2700;

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const easeIn = (t) => t * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const rgb = (s) => (s.match(/\d+(\.\d+)?/g) || ['241', '240', '236']).slice(0, 3).map(Number);
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;

// A wavy water surface across the whole screen, in screen pixels (its own full-screen svg,
// so it reads as a body of water rather than a box around the logo).
const WAVE = 90;
function waterPath(level, phase, vw, vh) {
  let d = `M0 ${level.toFixed(1)}`;
  for (let x = 0, i = 0; x < vw; x += WAVE, i += 1) {
    const amp = 6 * Math.sin(phase + i * 1.3);
    d += ` Q${(x + WAVE / 2).toFixed(1)} ${(level - amp).toFixed(1)} ${(x + WAVE).toFixed(1)} ${level.toFixed(1)}`;
  }
  return `${d} V${vh} H0 Z`;
}

const SPLASH = Array.from({ length: 7 }, (_, i) => ({
  angle: -Math.PI / 2 + (i - 3) * 0.38,
  speed: 0.3 + (i % 3) * 0.07,
  r: 4 + (i % 3) * 2.2,
}));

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
    const drop = q('.kl-drop');
    const puddle = q('.kl-puddle');
    const blur = q('.kl-blur');
    const liquid = q('.kl-liquid');
    const sea = root.querySelector('.kl__sea');
    const water = sea.querySelector('.kl-water');
    let box = { top: 0, scale: 1 }; // where the logo svg sits on screen, to line the water up with it
    let vw = window.innerWidth;
    let vh = window.innerHeight;
    const dot = q('.kl-dot');
    const letters = [...svg.querySelectorAll('.kl-letter')];
    const splash = [...svg.querySelectorAll('.kl-splash')];
    const ink = rgb(getComputedStyle(root).color);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const centers = [];
    let dotX = W / 2;
    let raf = 0;
    let t0 = 0;
    let cancelled = false;

    function layout() {
      const gap = -6;
      const widths = letters.map((l) => l.getComputedTextLength());
      const total = widths.reduce((a, b) => a + b, 0) + gap * (letters.length - 1) + 30; // room for the dot
      let x = (W - total) / 2;
      letters.forEach((l, i) => {
        l.setAttribute('x', x.toFixed(1));
        centers[i] = x + widths[i] / 2;
        x += widths[i] + gap;
      });
      dotX = x + 20;
      measure();
    }

    function measure() {
      const r = svg.getBoundingClientRect();
      const rr = root.getBoundingClientRect();
      box = { top: r.top - rr.top, scale: r.height / H };
      vw = rr.width;
      vh = rr.height;
      sea.setAttribute('viewBox', `0 0 ${vw.toFixed(0)} ${vh.toFixed(0)}`);
    }

    function finalState() {
      letters.forEach((l) => l.removeAttribute('transform'));
      liquid.removeAttribute('filter');
      liquid.style.fill = mix(ink, ink, 1);
      [drop, puddle].forEach((el) => el.setAttribute('rx', 0));
      water.setAttribute('d', '');
      dot.setAttribute('cx', dotX);
      dot.setAttribute('cy', BASE - 10);
      dot.setAttribute('r', 10);
    }

    function frame(now) {
      if (!t0) t0 = now;
      let t = now - t0;
      if (loop) t %= LOOP_MS;

      // 1. the drop falls (0–560 ms), stretching as it speeds up
      const fall = seg(t, 0, 560);
      drop.setAttribute('cy', (-50 + (BASE - 14 + 50) * easeIn(fall)).toFixed(1));
      drop.setAttribute('rx', t < 560 ? 12 : 0);
      drop.setAttribute('ry', t < 560 ? (15 + 10 * fall).toFixed(1) : 0);

      // 2. it splashes into a puddle (560–860), which is then drawn up into the letters (860–1380)
      const grow = seg(t, 560, 860);
      const shrink = seg(t, 860, 1380);
      const prx = t < 560 ? 0 : t < 860 ? 250 * easeOut(grow) : 250 * (1 - easeOut(shrink));
      puddle.setAttribute('rx', prx.toFixed(1));
      puddle.setAttribute('ry', t < 560 ? 0 : (11 * (1 - shrink * 0.7)).toFixed(1));
      const st = t - 570;
      SPLASH.forEach((p, i) => {
        const el = splash[i];
        if (st < 0 || st > 900) {
          el.setAttribute('r', 0);
          return;
        }
        const x = W / 2 + Math.cos(p.angle) * p.speed * st;
        const y = BASE - 4 + Math.sin(p.angle) * p.speed * st + 0.0012 * st * st;
        el.setAttribute('cx', x.toFixed(1));
        el.setAttribute('cy', Math.min(y, BASE).toFixed(1));
        el.setAttribute('r', y > BASE ? 0 : p.r);
      });

      // 3. K, Y, M rise out of the water (820–1450), then 4. jiggle like jelly, settling
      letters.forEach((l, i) => {
        const rise = easeOutBack(seg(t, 820 + i * 80, 1420 + i * 80));
        const jt = t - 1380 - i * 70;
        let sx = 1;
        let sy = 1;
        if (jt > 0) {
          const k = Math.exp(-jt / 280) * 0.1;
          const w = Math.sin(jt / 48);
          sx = 1 + k * w;
          sy = 1 - k * w;
        }
        const c = centers[i] ?? W / 2;
        l.setAttribute(
          'transform',
          `translate(${c.toFixed(1)} ${BASE}) scale(${sx.toFixed(3)} ${Math.max(0.001, rise * sy).toFixed(3)}) translate(${(-c).toFixed(1)} ${-BASE})`,
        );
      });

      // the liquid look fades out as the letters set
      const b = t < 1350 ? 9 : 9 * (1 - seg(t, 1350, 1950));
      blur.setAttribute('stdDeviation', b.toFixed(2));
      if (b < 0.25) liquid.removeAttribute('filter');
      else liquid.setAttribute('filter', 'url(#kl-goo)');

      // 5. colour: water → ink while the water drains away below the letters
      liquid.style.fill = mix(WATER, ink, easeOut(seg(t, 1400, 2000)));
      const high = BASE - 58;
      const low = H + 24;
      const level = t < 800 ? low : t < 1450 ? low - (low - high) * easeOut(seg(t, 800, 1050)) : high + (low - high) * easeIn(seg(t, 1450, 2100));
      water.setAttribute('d', level >= low ? '' : waterPath(box.top + level * box.scale, now / 140, vw, vh));

      // 6. the dot lands last, with a little bounce
      const df = seg(t, 2000, 2280);
      let dy = -30 + (BASE - 10 + 30) * easeIn(df);
      if (t > 2280) dy = BASE - 10 - 14 * Math.abs(Math.sin((t - 2280) / 75)) * Math.exp(-(t - 2280) / 130);
      dot.setAttribute('cx', dotX.toFixed(1));
      dot.setAttribute('cy', dy.toFixed(1));
      dot.setAttribute('r', t < 2000 ? 0 : 10);

      // 7. (intro only) the whole screen drains away from the top
      if (!loop) {
        const e = seg(t, 2650, 3250);
        root.style.clipPath = e > 0 ? `inset(${(easeIn(e) * 100).toFixed(2)}% 0 0 0)` : '';
        if (e >= 1) {
          done.current?.();
          return;
        }
      }
      raf = requestAnimationFrame(frame);
    }

    // Letters are measured in Inter, so wait for it (at most 0.8 s).
    Promise.race([document.fonts?.load(`600 ${SIZE}px Inter`), new Promise((r) => setTimeout(r, 800))])
      .catch(() => {})
      .then(() => {
        if (cancelled) return;
        layout();
        if (reduce) finalState();
        else raf = requestAnimationFrame(frame);
      });

    window.addEventListener('resize', measure);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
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
      <svg ref={svgRef} className="kl__svg" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs>
          <filter id="kl-goo" x="-20%" y="-60%" width="140%" height="220%">
            <feGaussianBlur className="kl-blur" in="SourceGraphic" stdDeviation="9" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
        <g className="kl-liquid" filter="url(#kl-goo)">
          {['K', 'Y', 'M'].map((letter) => (
            <text key={letter} className="kl-letter" y={BASE} fontSize={SIZE} transform={`scale(1 0.001)`}>
              {letter}
            </text>
          ))}
          <ellipse className="kl-puddle" cx={W / 2} cy={BASE - 4} rx="0" ry="0" />
          <ellipse className="kl-drop" cx={W / 2} cy="-50" rx="12" ry="15" />
          {SPLASH.map((_, i) => (
            <circle key={i} className="kl-splash" r="0" />
          ))}
        </g>
        <circle className="kl-dot" r="0" />
      </svg>
      <svg className="kl__sea" preserveAspectRatio="none" aria-hidden="true">
        <path className="kl-water" d="" />
      </svg>
      <p className="kl__words" aria-hidden="true">
        <span>Know</span>
        <span>Your</span>
        <span>Money</span>
      </p>
    </div>
  );
}
