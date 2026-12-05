// Summer sky (spec: docs/superpowers/specs/2026-12-05-summer-sky-design.md). On the Sunny mood, a flat
// hand-drawn sun crosses the Overview header with India time and a moon in its real phase follows at
// night. JavaScript only places it (once a minute); the rays breathe with CSS keyframes.
import { useEffect, useRef, useState } from 'react';
import { useMood } from '../../app/useMood';
import { moonPhaseAt, skyAt } from '../../lib/sky';
import { skyNow } from '../../lib/skyClock';
import { skyAreaVars, useSkyArea } from './useSkyArea';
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

export default function SummerSky() {
  const { mood, effects } = useMood();
  const [now, setNow] = useState(skyNow);
  const [hidden, setHidden] = useState(() => document.hidden);
  const ref = useRef(null);
  const on = mood === 'SUNNY';
  const area = useSkyArea(ref, on);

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
  Object.assign(vars, skyAreaVars(area));

  return (
    <div ref={ref} className={cls.join(' ')} aria-hidden="true" style={vars}>
      {sky.body === 'sun' ? <Sun /> : <Moon phase={moonPhaseAt(now)} />}
    </div>
  );
}
