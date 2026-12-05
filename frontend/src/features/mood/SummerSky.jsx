// Summer sky (spec: docs/superpowers/specs/2026-12-05-summer-sky-design.md). On the Sunny mood, a flat
// hand-drawn sun crosses the Overview header with India time and a moon in its real phase follows at
// night. JavaScript only places it (once a minute); the rays breathe with CSS keyframes.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useCurrentUser } from '../../app/useAuth';
import { useMood } from '../../app/useMood';
import { moonPhaseAt, skyAt } from '../../lib/sky';
import { skyNow } from '../../lib/skyClock';
import './sky.css';

const R = 100; // disc radius in SVG units
const RAY_IN = 112; // rays start a small gap outside the disc
const RAYS = 11;

// A slightly uneven, hand-cut edge; fixed shape, built once.
const DISC = (() => {
  const pts = [];
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    const r = R + 2.6 * Math.sin(3 * a + 1) + 1.6 * Math.sin(7 * a + 2) + 0.8 * Math.sin(13 * a);
    pts.push(`${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
})();

// Long rays alternate with short dashes; lengths, widths and timing vary a little, like the reference.
const RAY_SET = Array.from({ length: RAYS * 2 }, (_, i) => {
  const long = i % 2 === 0;
  const wobble = Math.sin(i * 2.3 + 0.7);
  return {
    angle: (i * 360) / (RAYS * 2),
    len: long ? 40 + 5 * wobble : 17 + 3 * wobble,
    width: long ? 13 + 2 * Math.sin(i * 1.7) : 10,
    delay: (-0.12 * ((i * 7) % 5)).toFixed(2),
  };
});

/** Lit part of a moon of radius r at phase p (0 new, 0.5 full); waxing lit on the right. */
function moonLitPath(p, r) {
  const rx = Math.abs(Math.cos(2 * Math.PI * p)) * r;
  const waxing = p < 0.5;
  const crescent = waxing ? p < 0.25 : p > 0.75;
  const outer = waxing ? 1 : 0;
  const inner = waxing ? (crescent ? 0 : 1) : crescent ? 1 : 0;
  return `M0,${-r}A${r},${r} 0 0 ${outer} 0,${r}A${rx.toFixed(1)},${r} 0 0 ${inner} 0,${-r}Z`;
}

function Sun() {
  return (
    <svg className="summer-sky__body summer-sky__sun" viewBox="-160 -160 320 320">
      <g className="sky-rays">
        {RAY_SET.map((ray) => (
          <g key={ray.angle} transform={`rotate(${ray.angle})`}>
            <line
              className="sky-ray"
              x1="0"
              y1={-RAY_IN}
              x2="0"
              y2={-RAY_IN - ray.len}
              strokeWidth={ray.width}
              style={{ animationDelay: `${ray.delay}s` }}
            />
          </g>
        ))}
      </g>
      <path className="sky-disc" d={DISC} />
    </svg>
  );
}

function Moon({ phase }) {
  return (
    <svg className="summer-sky__body summer-sky__moon" viewBox="-110 -110 220 220">
      <circle className="sky-moon-dark" r={R} />
      <path className="sky-moon-lit" d={moonLitPath(phase, R)} />
    </svg>
  );
}

// Right edge of the text inside `els`, relative to `left` (element boxes are full width; text isn't).
function textRight(els, left) {
  let right = 0;
  for (const el of els) {
    if (!el) continue;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) right = Math.max(right, r.right - left);
    }
    for (const chip of el.querySelectorAll('.chip')) right = Math.max(right, chip.getBoundingClientRect().right - left);
  }
  return right;
}

/**
 * Where the arc may go so it never sits behind text. Prefer the full height to the right of all the
 * welcome text; if a long name leaves no room there, use the strip above the name (crumb and
 * "Welcome back," rows) with a smaller body.
 */
function measureArea(head, bodyPx) {
  const box = head.getBoundingClientRect();
  const pad = 12;
  const name = head.querySelector('.ov-hello__name');
  const meta = head.querySelector('.ov-hello__meta');
  const top = [head.querySelector('.overview__crumb'), head.querySelector('.ov-hello > p')];
  const right = box.width - 4;
  const fullLeft = textRight([...top, name, meta], box.left) + pad;
  if (right - fullLeft >= bodyPx * 2.2) {
    return { left: fullLeft, right, height: box.height, body: bodyPx };
  }
  const bandH = name ? name.getBoundingClientRect().top - box.top - 4 : box.height;
  // Smaller than the strip so the sun still rises and sets in it.
  const body = Math.max(28, Math.min(bodyPx, bandH * 0.6));
  return { left: textRight(top, box.left) + pad, right, height: bandH, body };
}

export default function SummerSky() {
  const { mood, effects } = useMood();
  const { data: user } = useCurrentUser();
  const [now, setNow] = useState(skyNow);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [area, setArea] = useState(null);
  const ref = useRef(null);
  const on = mood === 'SUNNY';

  // Measure the free space on mount, on resize, after fonts load, and whenever the text changes
  // (name, the clients/sessions line once the summary loads, the period in the crumb).
  const userName = user?.name;
  useLayoutEffect(() => {
    const el = ref.current;
    const head = el?.parentElement;
    if (!on || !head) return undefined;
    const measure = () => {
      const bodyPx = parseFloat(getComputedStyle(el).getPropertyValue('--body-max')) || 109;
      const next = measureArea(head, bodyPx);
      setArea((prev) =>
        prev && ['left', 'right', 'height', 'body'].every((k) => Math.round(prev[k]) === Math.round(next[k])) ? prev : next,
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(head);
    const mo = new MutationObserver(measure);
    mo.observe(head, { childList: true, characterData: true, subtree: true });
    document.fonts?.ready.then(measure);
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [on, userName]);

  useEffect(() => {
    if (!on) return undefined;
    const tick = () => setNow(skyNow());
    const onVisibility = () => {
      setHidden(document.hidden);
      if (!document.hidden) tick();
    };
    tick();
    const id = setInterval(tick, 60000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [on]);

  if (!on) return null;
  const sky = skyAt(now);
  const cls = [
    'summer-sky',
    `summer-sky--${sky.phase}`,
    effects ? '' : 'summer-sky--still',
    hidden ? 'summer-sky--paused' : '',
  ].filter(Boolean);

  const vars = { '--sky-x': sky.x.toFixed(4), '--sky-y': sky.y.toFixed(4), '--sky-dim': sky.dim.toFixed(3) };
  if (area) {
    Object.assign(vars, {
      '--c0': `${Math.round(area.left + area.body / 2)}px`,
      '--c1': `${Math.round(Math.max(area.left + area.body / 2, area.right - area.body / 2))}px`,
      '--sky-h': `${Math.round(area.height)}px`,
      '--body': `${Math.round(area.body)}px`,
    });
  }

  return (
    <div ref={ref} className={cls.join(' ')} aria-hidden="true" style={vars}>
      {sky.body === 'sun' ? <Sun /> : <Moon phase={moonPhaseAt(now)} />}
    </div>
  );
}
