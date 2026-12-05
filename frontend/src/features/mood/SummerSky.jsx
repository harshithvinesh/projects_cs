// Summer sky (spec: docs/superpowers/specs/2026-12-05-summer-sky-design.md). On the Sunny mood, a flat
// hand-drawn sun crosses the Overview header with India time and a moon in its real phase follows at
// night, passing behind two ink clouds (spec: 2026-12-05-budget-weather-design.md). JavaScript only
// places it (once a minute); the rays breathe and the clouds drift with CSS keyframes.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useMood } from '../../app/useMood';
import { moonPhaseAt, skyAt, summerClouds } from '../../lib/sky';
import { FRONT, cloudCreases, cloudHatching, cloudOutline } from '../../lib/inkCloud';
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

const CLOUD_D = cloudOutline(FRONT);
const CLOUD_CREASES = cloudCreases(FRONT);
const CLOUD_H = 112;

/** A chalk (dark) or paper (light) ink cloud, the same drawing as the Rainy sky's, without rain. */
function InkCloud({ cloud }) {
  const clip = useId();
  const hatch = useMemo(() => cloudHatching(cloud.size, cloud.seed, 26), [cloud.size, cloud.seed]);
  return (
    <div
      className="summer-cloud"
      style={{ left: cloud.left, top: cloud.top, width: cloud.size, height: Math.round((cloud.size * CLOUD_H) / 200) }}
    >
      <svg viewBox={`0 0 200 ${CLOUD_H}`}>
        <defs>
          <clipPath id={clip}>
            <path d={CLOUD_D} />
          </clipPath>
        </defs>
        <path className="summer-cloud__fill" d={CLOUD_D} />
        <path className="summer-cloud__hatch" d={hatch} clipPath={`url(#${clip})`} />
        <path className="summer-cloud__crease" d={CLOUD_CREASES} />
      </svg>
    </div>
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
      {summerClouds(area).map((c) => (
        <InkCloud key={c.key} cloud={c} />
      ))}
    </div>
  );
}
