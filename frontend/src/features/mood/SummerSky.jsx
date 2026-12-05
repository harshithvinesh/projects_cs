// Summer sky (spec: docs/superpowers/specs/2026-12-05-summer-sky-design.md). On the Sunny mood, a flat
// hand-drawn sun sits at one spot beside the Overview's welcome text (the owner's drawing, Dec 2026),
// with an ink cloud in front of its lower left, a smaller one to its right and birds flapping beside it.
// India time still sets its colour (deeper and dimmer from 16:30) and puts a moon in its real phase in
// the same spot at night. The rays breathe, the clouds drift and the birds flap with CSS keyframes.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useMood } from '../../app/useMood';
import { moonPhaseAt, skyAt, summerScene } from '../../lib/sky';
import { FRONT, cloudCreases, cloudHatching, cloudOutline } from '../../lib/inkCloud';
import { skyNow } from '../../lib/skyClock';
import { DISC, R, RAY_IN, RAY_SET, moonLitPath } from '../../lib/sunShape';
import { skyAreaVars, useSkyArea } from './useSkyArea';
import './sky.css';

// Box for a body of `size` px centred on (x, y).
const boxAt = ({ x, y }, size) => ({ left: x - size / 2, top: y - size / 2, width: size, height: size });

function Sun({ style }) {
  return (
    <svg className="summer-sky__body summer-sky__sun" viewBox="-160 -160 320 320" style={style}>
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

// A bird in one marker stroke: two curved wings meeting at the body (0, 0).
const BIRD_D = 'M-11,-2.5Q-6,-8 0,0Q6,-8 11,-2.5';

/** A small bird that only flaps its wings in place (no flying across). */
function Bird({ bird }) {
  return (
    <svg
      className="summer-bird"
      viewBox="-12 -9 24 12"
      style={{
        left: bird.x - bird.size / 2,
        top: bird.y - bird.size * 0.375,
        width: bird.size,
        height: bird.size / 2,
        animationDelay: `${bird.delay}s`,
      }}
    >
      <path d={BIRD_D} />
    </svg>
  );
}

function Moon({ phase, style }) {
  return (
    <svg className="summer-sky__body summer-sky__moon" viewBox="-110 -110 220 220" style={style}>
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

  const vars = { '--sky-dim': sky.dim.toFixed(3) };
  Object.assign(vars, skyAreaVars(area));
  const scene = summerScene(area);

  return (
    <div ref={ref} className={cls.join(' ')} aria-hidden="true" style={vars}>
      {scene &&
        (sky.body === 'sun' ? (
          <Sun style={boxAt(scene.sun, scene.sun.size)} />
        ) : (
          <Moon phase={moonPhaseAt(now)} style={boxAt(scene.sun, scene.sun.size * 0.62)} />
        ))}
      {scene?.clouds.map((c) => (
        <InkCloud key={c.key} cloud={c} />
      ))}
      {sky.body === 'sun' && scene?.birds.map((b) => <Bird key={b.key} bird={b} />)}
    </div>
  );
}
