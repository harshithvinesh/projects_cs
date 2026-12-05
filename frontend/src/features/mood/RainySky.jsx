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

/**
 * One group in the middle of the free area: a big, foggy cloud behind and two smaller clouds close
 * together in front (rain falls from these). Sizes come from the room; no group if there's no room.
 */
function cloudGroup(area) {
  if (!area) return null;
  const room = Math.max(0, area.right - area.left);
  const s = Math.min(area.body * 1.3, area.height / 1.5, room / 2);
  if (s < 20) return null;
  const big = s * 1.5;
  const cx = area.left + room / 2;
  return {
    back: { left: Math.round(cx - big / 2), top: 0, size: Math.round(big) },
    fronts: [
      { key: 'left', left: Math.round(cx - 0.36 * s - s / 2), top: Math.round(big * 0.2), size: Math.round(s), bolt: false },
      { key: 'right', left: Math.round(cx + 0.36 * s - s / 2), top: Math.round(big * 0.26), size: Math.round(s), bolt: true },
    ],
    fog: { left: Math.round(cx - s), top: Math.round(big * 0.2 + s * 0.36), width: Math.round(s * 2), height: Math.round(s * 0.24) },
  };
}

const box = (c) => ({ left: c.left, top: c.top, width: c.size, height: c.size });

function Cloud({ cloud, rain }) {
  return (
    <div className={`rainy-cloud ${rain ? 'rainy-cloud--front' : 'rainy-cloud--back'}`} style={box(cloud)}>
      <svg viewBox="0 0 100 100">
        {rain && (
          <g className="rain-drops">
            {DRIZZLE.map((x, i) => (
              <line key={x} className="rain-drop" x1={x} y1="52" x2={x} y2="60" style={{ animationDelay: `${-i * 0.37}s` }} />
            ))}
            {STORM_ONLY.map((x, i) => (
              <line key={x} className="rain-drop rain-drop--storm" x1={x} y1="52" x2={x} y2="60" style={{ animationDelay: `${-i * 0.23 - 0.1}s` }} />
            ))}
          </g>
        )}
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
  const group = cloudGroup(area);
  const cls = ['rainy-sky', stormy && 'rainy-sky--storm', !effects && 'rainy-sky--still', hidden && 'rainy-sky--paused'].filter(Boolean);
  return (
    <div ref={ref} className={cls.join(' ')} aria-hidden="true" style={skyAreaVars(area)}>
      {group && (
        <>
          <Cloud cloud={group.back} />
          {group.fronts.map((c) => (
            <Cloud key={c.key} cloud={c} rain />
          ))}
          <div className="rainy-fog" style={group.fog} />
        </>
      )}
    </div>
  );
}

export default function RainySky() {
  const { mood, effects } = useMood();
  return mood === 'RAINY' ? <RainyScene effects={effects} /> : null;
}
