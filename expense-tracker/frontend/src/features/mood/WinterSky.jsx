// Winter sky (spec: docs/superpowers/specs/2026-12-06-autumn-winter-skies-design.md). On the Winter mood, an
// aurora camp sits in the free space beside the Overview's welcome text: a tent and a stargazer under the
// northern lights, which grow stronger the more of this month's earnings you keep (auroraFor in
// lib/aurora.js); clouds cover them when spending beats earnings. A tap sends a shooting star and a wish.
// Never shows an amount. CSS animates it all: each ribbon is a fixed wave twice the width that slides.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useMood } from '../../app/useMood';
import { auroraFor, WISHES } from '../../lib/aurora';
import { useSummary } from '../dashboard/useDashboard';
import { skyAreaVars, useSkyArea, useTabHidden } from './useSkyArea';
import './winter.css';

const VB = { w: 400, h: 222 };
const MIN_W = 150;
const BUBBLE_MIN_W = 260;
const WISH_MS = 2600;
const TAU = Math.PI * 2;

function seeded(n) {
  let x = n;
  return () => (x = (x * 9301 + 49297) % 233280) / 233280;
}
const STARS = (() => {
  const r = seeded(13);
  return Array.from({ length: 55 }, () => ({ delay: (r() * 3).toFixed(1), x: Math.round(r() * 400), y: Math.round(r() * 140), r: (0.5 + r() * 1.1).toFixed(1) }));
})();
const CLOUD_HATCH = Array.from({ length: 40 }, (_, i) => `M${i * 10},72 L${i * 10 - 6},96`).join(' ');

/**
 * Ribbon i as one closed path from x = -10 to 810: every wave repeats each 400 units, so sliding it
 * 400 to the left loops without a seam. `f` (0..1) is the aurora's strength.
 */
function ribbonPath(i, f) {
  const base = 120 - i * 14;
  const height = (40 + i * 10) * f;
  const top = [];
  const bot = [];
  for (let x = -10; x <= 810; x += 10) {
    const u = (x / 400) * TAU;
    const w = Math.sin(2 * u + i * 1.7) * 14 + Math.sin(4 * u + i) * 6;
    bot.push(`${x},${(base + w).toFixed(1)}`);
    top.push(`${x},${(base + w - height * (0.6 + 0.4 * Math.sin(3 * u + i))).toFixed(1)}`);
  }
  return `M${bot.join(' L')} L${top.reverse().join(' L')} Z`;
}

/** The camp's box: right-aligned in the free area, as wide as fits the room and the height. */
function campBox(area) {
  if (!area) return null;
  const width = Math.min(area.right - area.left, (area.height * VB.w) / VB.h);
  if (width < MIN_W) return null;
  return { left: Math.round(area.right - width), top: 0, width: Math.round(width), height: Math.round((width * VB.h) / VB.w) };
}

function Bubble({ x, y, text }) {
  const w = Math.round(text.length * 6.1 + 22);
  const h = 26;
  const tx = x + 14;
  return (
    <g className="winter-bubble">
      <path className="winter-bubble__shape" d={`M${tx},${y + h - 2} L${tx - 6},${y + h + 9} L${tx + 10},${y + h - 2} Z`} />
      <rect className="winter-bubble__shape" x={x} y={y} width={w} height={h} rx="13" />
      <rect className="winter-bubble__patch" x={tx + 1} y={y + h - 3} width="9" height="3" />
      <text className="winter-bubble__text" x={x + w / 2} y={y + 17} textAnchor="middle">
        {text}
      </text>
    </g>
  );
}

function WinterScene({ effects }) {
  const ref = useRef(null);
  const area = useSkyArea(ref, true);
  const hidden = useTabHidden();
  const summary = useSummary(); // this month, like the Budget card
  const ids = useId().replace(/:/g, '');
  const [wish, setWish] = useState(0); // taps so far; wish (n - 1) % 4 shows for a moment
  const [wishing, setWishing] = useState(false);

  useEffect(() => {
    if (!wishing) return undefined;
    const t = setTimeout(() => setWishing(false), WISH_MS);
    return () => clearTimeout(t);
  }, [wishing, wish]);

  const calm = summary.isPending || summary.error;
  const aurora = calm ? { stage: 'faint', strength: 0.15, line: null } : auroraFor(summary.data);
  const ribbons = useMemo(() => [0, 1, 2].map((i) => ribbonPath(i, aurora.strength)), [aurora.strength]);
  const box = campBox(area);
  const line = wishing ? WISHES[(wish - 1) % WISHES.length] : aurora.line;
  const starX = 60 + ((wish * 73) % 200);
  const cls = ['winter-sky', `winter-sky--${aurora.stage}`, !effects && 'winter-sky--still', hidden && 'winter-sky--paused'].filter(Boolean);

  const makeWish = () => {
    setWish((n) => n + 1);
    setWishing(true);
  };

  return (
    <div ref={ref} className={cls.join(' ')} aria-hidden="true" style={skyAreaVars(area)}>
      {box && (
        <svg className="winter-sky__drawing" viewBox={`0 0 ${VB.w} ${VB.h}`} style={box} onClick={makeWish}>
          <defs>
            <clipPath id={`${ids}panel`}>
              <rect x="0" y="0" width={VB.w} height={VB.h} rx="18" />
            </clipPath>
            {[0, 1, 2].map((i) => (
              <linearGradient key={i} id={`${ids}g${i}`} x1="0" y1="1" x2="0" y2="0">
                <stop offset="0" stopColor="var(--tint)" stopOpacity={0.85 - i * 0.18} />
                <stop offset=".55" stopColor={i === 1 ? 'var(--ws-green)' : 'var(--tint)'} stopOpacity={0.45 - i * 0.1} />
                <stop offset="1" stopColor="var(--tint)" stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          <g clipPath={`url(#${ids}panel)`}>
            <rect className="winter-night" x="0" y="0" width={VB.w} height={VB.h} />
            {STARS.map((s) => (
              <circle key={`${s.x},${s.y}`} className="winter-star" style={{ animationDelay: `-${s.delay}s` }} cx={s.x} cy={s.y} r={s.r} />
            ))}
            {aurora.stage !== 'clouds' && (
              <g className="winter-aurora" style={{ opacity: (0.55 + 0.45 * aurora.strength).toFixed(2) }}>
                {ribbons.map((d, i) => (
                  <g key={i} className={`winter-ribbon winter-ribbon--${i}`}>
                    <path className="winter-ribbon__slide" d={d} fill={`url(#${ids}g${i})`} />
                  </g>
                ))}
              </g>
            )}
            {aurora.stage === 'clouds' && (
              <g className="winter-clouds">
                <path
                  className="winter-clouds__body"
                  d="M-10,70 C40,50 90,64 130,58 C180,40 240,62 280,52 C330,40 380,58 410,50 L410,100 L-10,100 Z"
                />
                <path className="winter-clouds__hatch" d={CLOUD_HATCH} />
              </g>
            )}
            {wishing && effects && !hidden && (
              <path key={wish} className="winter-shooting" d={`M${starX},20 L${starX - 26},26`} />
            )}
            <path
              className="winter-mountains"
              d="M-10,222 L-10,150 L50,96 L92,140 L150,84 L214,150 L262,112 L330,160 L370,128 L410,150 L410,222 Z"
            />
            <path className="winter-snowcap" d="M50,96 L64,109 L56,108 L46,114 L40,105 Z M150,84 L166,100 L156,98 L146,106 L138,96 Z M262,112 L274,122 L262,120 L254,124 Z" />
            <path className="winter-ground" d="M-10,222 L-10,188 C80,176 200,184 410,176 L410,222 Z" />
            <g transform="translate(300 196)">
              <path className="winter-tent" d="M-30,0 L0,-34 L30,0 Z" />
              <path className="winter-tent__door" d="M-8,0 L0,-20 L8,0 Z" />
              <path className="winter-line" d="M0,-34 L0,-40" />
              <path className="winter-tint" d="M0,-40 L9,-37 L0,-34 Z" />
            </g>
            <g transform="translate(250 194)">
              <circle className="winter-gazer__head" cx="0" cy="-16" r="5" />
              <path className="winter-tint winter-tint--lined" d="M-6,0 C-6,-8 6,-8 6,0 Z" />
              <path className="winter-tint" d="M-4,-20 C-4,-26 4,-26 4,-20" />
            </g>
          </g>
          <rect className="winter-frame" x="0" y="0" width={VB.w} height={VB.h} rx="18" />
          {line && box.width >= BUBBLE_MIN_W && <Bubble key={line} x={16} y={16} text={line} />}
        </svg>
      )}
    </div>
  );
}

export default function WinterSky() {
  const { mood, effects } = useMood();
  return mood === 'WINTER' ? <WinterScene effects={effects} /> : null;
}
