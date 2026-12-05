// Rainy sky (specs: docs/superpowers/specs/2026-12-05-rainy-sky-design.md, 2026-12-05-budget-weather-design.md).
// On the Rainy mood, an ink-drawn group beside the Overview's welcome text works as a budget gauge:
// an ink sun (calm), a huge cloud over the sun (getting close), rain (dangerously close), and a
// thunderstorm (over budget, a late bill or a client late paying). CSS animates it all.
import { useId, useMemo, useRef } from 'react';
import { BACK, FRONT, cloudCreases, cloudHatching, cloudOutline } from '../../lib/inkCloud';
import { useMood } from '../../app/useMood';
import { useWeather } from '../dashboard/useWeather';
import InkSun from './InkSun';
import { skyAreaVars, useSkyArea, useTabHidden } from './useSkyArea';
import './rain.css';

const FRONT_D = cloudOutline(FRONT);
const BACK_D = cloudOutline(BACK);
const FRONT_CREASES = cloudCreases(FRONT);
const BACK_CREASES = cloudCreases(BACK);
const DRIZZLE = [40, 64, 88, 112, 136, 160];
const STORM_ONLY = [52, 76, 100, 124, 148, 28];
const BOLT = 'M108,96L94,128L106,128L96,160L124,120L110,120L120,96Z';
// Front clouds draw their rain below the outline, so their box is taller than the back cloud's.
const BACK_H = 112;
const FRONT_H = 170;

/**
 * One group in the middle of the free area: a big cloud behind and two smaller clouds close together
 * in front (rain falls from these). Sizes come from the room; no group if there's no room.
 */
function cloudGroup(area) {
  if (!area) return null;
  const room = Math.max(0, area.right - area.left);
  const s = Math.min(area.body * 1.3, area.height / 1.5, room / 2);
  if (s < 20) return null;
  const big = s * 1.5;
  const cx = area.left + room / 2;
  return {
    back: { left: Math.round(cx - big / 2), top: 0, size: Math.round(big), seed: 7 },
    // The calm step's sun: disc radius 0.3 s (its box is 3.2 × the radius), just right of the middle.
    sun: { left: Math.round(cx + 0.15 * s - 0.48 * s), top: Math.round(big * 0.36 - 0.48 * s), size: Math.round(0.96 * s) },
    fronts: [
      { key: 'left', left: Math.round(cx - 0.36 * s - s / 2), top: Math.round(big * 0.2), size: Math.round(s), seed: 11, bolt: false },
      { key: 'right', left: Math.round(cx + 0.36 * s - s / 2), top: Math.round(big * 0.26), size: Math.round(s), seed: 23, bolt: true },
    ],
  };
}

function Cloud({ cloud, rain, stormy }) {
  const clip = useId();
  const h = rain ? FRONT_H : BACK_H;
  const d = rain ? FRONT_D : BACK_D;
  // More of the cloud is shaded in a storm; the back cloud a little less than the front ones.
  const reach = (stormy ? 60 : 30) - (rain ? 0 : 6);
  const hatch = useMemo(() => cloudHatching(cloud.size, cloud.seed, reach), [cloud.size, cloud.seed, reach]);
  return (
    <div
      className={`rainy-cloud ${rain ? 'rainy-cloud--front' : 'rainy-cloud--back'}`}
      style={{ left: cloud.left, top: cloud.top, width: cloud.size, height: Math.round((cloud.size * h) / 200) }}
    >
      <svg viewBox={`0 0 200 ${h}`}>
        <defs>
          <clipPath id={clip}>
            <path d={d} />
          </clipPath>
        </defs>
        {rain && (
          <g className="rain-drops">
            {DRIZZLE.map((x, i) => (
              <line key={x} className="rain-drop" x1={x} y1={118 + (i % 3) * 6} x2={x - 2} y2={132 + (i % 3) * 6} style={{ animationDelay: `${-i * 0.29}s` }} />
            ))}
            {STORM_ONLY.map((x, i) => (
              <line key={x} className="rain-drop rain-drop--storm" x1={x} y1={124 + (i % 2) * 8} x2={x - 2} y2={138 + (i % 2) * 8} style={{ animationDelay: `${-i * 0.21 - 0.1}s` }} />
            ))}
          </g>
        )}
        {cloud.bolt && <path className="rain-bolt" d={BOLT} />}
        <path className="rain-cloud" d={d} />
        <path className="rain-hatch" d={hatch} clipPath={`url(#${clip})`} />
        <path className="rain-crease" d={rain ? FRONT_CREASES : BACK_CREASES} />
      </svg>
    </div>
  );
}

function RainyScene({ effects }) {
  const ref = useRef(null);
  const area = useSkyArea(ref, true);
  const step = useWeather() ?? 'sun';
  const stormy = step === 'storm';
  const hidden = useTabHidden();
  const group = cloudGroup(area);
  const cls = ['rainy-sky', `rainy-sky--${step}`, !effects && 'rainy-sky--still', hidden && 'rainy-sky--paused'].filter(Boolean);
  return (
    <div ref={ref} className={cls.join(' ')} aria-hidden="true" style={skyAreaVars(area)}>
      {group && (
        <>
          <Cloud cloud={group.back} stormy={stormy} />
          <InkSun px={group.sun.size} style={{ left: group.sun.left, top: group.sun.top, width: group.sun.size, height: group.sun.size }} />
          {group.fronts.map((c) => (
            <Cloud key={c.key} cloud={c} stormy={stormy} rain />
          ))}
        </>
      )}
    </div>
  );
}

export default function RainySky() {
  const { mood, effects } = useMood();
  return mood === 'RAINY' ? <RainyScene effects={effects} /> : null;
}
