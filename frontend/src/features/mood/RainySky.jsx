// Rainy sky (spec: docs/superpowers/specs/2026-12-05-rainy-sky-design.md). On the Rainy mood, flat
// clouds with a drizzle sit beside the Overview's welcome text; when money needs attention (a late
// bill, a client late paying, an overspent month) it turns into a thunderstorm. CSS animates it all.
import { useRef } from 'react';
import { useMood } from '../../app/useMood';
import { useStorm } from '../dashboard/useStorm';
import { skyAreaVars, useSkyArea, useTabHidden } from './useSkyArea';
import './rain.css';

const CLOUD = 'M20,46A13,13 0 0 1 22,21A19,19 0 0 1 56,13A15,15 0 0 1 80,24A11,11 0 0 1 84,46Z';
const DRIZZLE = [26, 36, 46, 56, 66, 76];
const STORM_ONLY = [31, 51, 71, 41];
const BOLT = 'M52,40L44,62L52,62L46,84L62,56L54,56L60,40Z';

/** 1–3 clouds of size s, evenly spaced in the free area, with room to drift. */
function cloudLayout(area) {
  if (!area) return [];
  const room = Math.max(0, area.right - area.left);
  let s = Math.min(area.body * 1.3, area.height);
  const n = Math.max(1, Math.min(3, Math.floor(room / (s * 1.12))));
  s = Math.max(24, Math.min(s, room / n / 1.12));
  const slot = room / n;
  return Array.from({ length: n }, (_, i) => ({
    left: Math.round(area.left + slot * (i + 0.5) - s / 2),
    size: Math.round(s),
    bolt: i === Math.floor(n / 2),
    delay: -i * 5.3,
    drift: 16 + i * 2,
  }));
}

function Cloud({ cloud }) {
  return (
    <div
      className="rainy-cloud"
      style={{ left: cloud.left, width: cloud.size, height: cloud.size, animationDuration: `${cloud.drift}s`, animationDelay: `${cloud.delay}s` }}
    >
      <svg viewBox="0 0 100 100">
        <g className="rain-drops">
          {DRIZZLE.map((x, i) => (
            <line key={x} className="rain-drop" x1={x} y1="52" x2={x} y2="60" style={{ animationDelay: `${-i * 0.37}s` }} />
          ))}
          {STORM_ONLY.map((x, i) => (
            <line key={x} className="rain-drop rain-drop--storm" x1={x} y1="52" x2={x} y2="60" style={{ animationDelay: `${-i * 0.23 - 0.1}s` }} />
          ))}
        </g>
        {cloud.bolt && <path className="rain-bolt" d={BOLT} />}
        <path className="rain-cloud" d={CLOUD} />
      </svg>
    </div>
  );
}

function RainyScene({ effects }) {
  const ref = useRef(null);
  const area = useSkyArea(ref, true);
  const stormy = useStorm();
  const hidden = useTabHidden();
  const cls = ['rainy-sky', stormy && 'rainy-sky--storm', !effects && 'rainy-sky--still', hidden && 'rainy-sky--paused'].filter(Boolean);
  return (
    <div ref={ref} className={cls.join(' ')} aria-hidden="true" style={skyAreaVars(area)}>
      {cloudLayout(area).map((c) => (
        <Cloud key={c.left} cloud={c} />
      ))}
    </div>
  );
}

export default function RainySky() {
  const { mood, effects } = useMood();
  return mood === 'RAINY' ? <RainyScene effects={effects} /> : null;
}
