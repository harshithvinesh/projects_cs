import { useId, useMemo } from 'react';
import { DISC, RAY_IN, RAY_SET } from '../../lib/sunShape';

// The Rainy sky's calm step (spec: docs/superpowers/specs/2026-12-05-budget-weather-design.md): the summer
// sun's disc and rays drawn like the ink clouds, with an outline, outlined rays and pen hatching on its
// lower right. `px` is the drawn size, so hatching rows stay at least ~4.5 px apart.

function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Short diagonal strokes, more of them toward the lower-right edge of the disc. */
function sunHatching(px) {
  const rand = rng(5);
  const gap = Math.max(14, 4.5 / (px / 320));
  let d = '';
  for (let c = -40; c < 150; c += gap) {
    for (let t = -100; t < 100; ) {
      const len = 14 + rand() * 30;
      const x = c + t * 0.7;
      const y = t * 0.7 + 30;
      if (rand() < (x + y) / 140) d += `M${x.toFixed(1)},${y.toFixed(1)}l${(len * 0.7).toFixed(1)},${(-len * 0.7).toFixed(1)}`;
      t += len + 8 + rand() * 20;
    }
  }
  return d;
}

export default function InkSun({ px, style }) {
  const clip = useId();
  const hatch = useMemo(() => sunHatching(px), [px]);
  return (
    <svg className="ink-sun" viewBox="-160 -160 320 320" style={style} aria-hidden="true">
      <g>
        {RAY_SET.map((ray) => (
          <g key={ray.angle} transform={`rotate(${ray.angle})`}>
            <line className="ink-sun__ray" x1="0" y1={-RAY_IN} x2="0" y2={-RAY_IN - ray.len} style={{ animationDelay: `${ray.delay}s` }} />
            <path
              className="ink-sun__ray-ink"
              d={`M-5,${-RAY_IN}L-5,${-RAY_IN - ray.len}M5,${-RAY_IN}L5,${-RAY_IN - ray.len}`}
              style={{ animationDelay: `${ray.delay}s` }}
            />
          </g>
        ))}
      </g>
      <defs>
        <clipPath id={clip}>
          <path d={DISC} />
        </clipPath>
      </defs>
      <path className="ink-sun__disc" d={DISC} />
      <path className="ink-sun__hatch" d={hatch} clipPath={`url(#${clip})`} />
    </svg>
  );
}
