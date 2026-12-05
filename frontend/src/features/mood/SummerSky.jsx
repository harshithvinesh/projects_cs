// Summer sky (spec: docs/superpowers/specs/2026-12-05-summer-sky-design.md). On the Sunny mood, a flat
// hand-drawn sun crosses the Overview header with India time and a moon in its real phase follows at
// night. JavaScript only places it (once a minute); the rays breathe with CSS keyframes.
import { useEffect, useRef, useState } from 'react';
import { useMood } from '../../app/useMood';
import { moonPhaseAt, skyAt } from '../../lib/sky';
import { skyNow } from '../../lib/skyClock';
import { DISC, R, RAY_IN, RAY_SET, moonLitPath } from '../../lib/sunShape';
import { skyAreaVars, useSkyArea } from './useSkyArea';
import './sky.css';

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
