// Spring sky (spec: docs/superpowers/specs/2026-12-05-spring-sky-design.md). On the Spring mood, an ink
// blossom branch reaches in from the top right of the free space beside the Overview's welcome text and
// works as a savings gauge: bare when spending beats earnings, buds, blossoms opening one by one, then
// full bloom with falling petals and a butterfly (bloomFor in lib/bloom.js). CSS animates it all.
import { useRef } from 'react';
import { useMood } from '../../app/useMood';
import { bloomFor, BLOSSOMS, LEAVES } from '../../lib/bloom';
import { useSummary } from '../dashboard/useDashboard';
import { skyAreaVars, useSkyArea, useTabHidden } from './useSkyArea';
import './spring.css';

// The drawing's box (viewBox), anchored at its top right.
const VB = { x: 230, w: 480, h: 220 };
const MIN_W = 120;

const MAIN = 'M705,4 C640,18 590,30 530,52 C470,74 420,82 360,104 C320,118 290,132 262,150';
const TWIGS = [
  'M560,42 C548,22 540,14 522,8',
  'M470,72 C478,98 476,116 462,138',
  'M392,94 C380,74 368,66 346,60',
  'M318,124 C320,146 312,160 298,174',
];
// Pen hatching along the underside of the main branch.
const HATCH = Array.from({ length: 16 }, (_, i) => {
  const t = i / 15;
  return `M${(690 - t * 410).toFixed(1)},${(14 + t * 132).toFixed(1)}l-5,5`;
}).join('');
// [x, y, rotation], in the order they appear.
const LEAF_AT = [[612, 26, -20], [505, 66, 40], [440, 84, 160], [372, 104, 30], [300, 138, 150], [530, 20, -150], [470, 110, 60]];
// [x, y, scale], in the order they open.
const SPOTS = [[560, 42, 1], [470, 72, 1.1], [392, 94, 0.95], [522, 10, 0.8], [462, 138, 0.9], [346, 60, 0.85], [262, 150, 1], [640, 16, 0.75], [298, 174, 0.8], [420, 84, 0.7]];
const PETAL = 'M0,0 C-8,-4 -9,-14 -3,-17 L0,-14 L3,-17 C9,-14 8,-4 0,0 Z';
const SMALL_PETAL = 'M0,4 C-5,2 -6,-5 -2,-7 L0,-5 L2,-7 C6,-5 5,2 0,4 Z';

if (SPOTS.length !== BLOSSOMS || LEAF_AT.length !== LEAVES) throw new Error('Spring sky: drawing and bloom counts differ');

/** The branch's box: right-aligned in the free area, as wide as fits the room and the height. */
function branchBox(area) {
  if (!area) return null;
  const width = Math.min(area.right - area.left, (area.height * VB.w) / VB.h);
  if (width < MIN_W) return null;
  return { left: Math.round(area.right - width), top: 0, width: Math.round(width), height: Math.round((width * VB.h) / VB.w) };
}

function Spot({ at, index, open }) {
  const [x, y, s] = at;
  return (
    <g className={`spring-spot ${open ? 'is-open' : ''} ${index % 2 ? 'spring-spot--odd' : ''}`} transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="spring-bud">
        <path className="spring-bud__body" d="M0,-2 C-5,-6 -4,-14 0,-17 C4,-14 5,-6 0,-2 Z" />
        <path className="spring-bud__sepal" d="M0,0 C-5,-1 -6,-5 -3,-7 L0,-3 L3,-7 C6,-5 5,-1 0,0 Z" />
      </g>
      <g transform={`rotate(${(x * 7) % 72})`}>
        <g className="spring-flower">
          {[0, 72, 144, 216, 288].map((r) => (
            <g key={r} transform={`rotate(${r})`}>
              <path className="spring-petal" d={PETAL} />
              <path className="spring-petal__blush" d="M0,-1 C-3,-3 -3,-6 0,-8 C3,-6 3,-3 0,-1 Z" />
              <path className="spring-stamen" d="M0,0 L0,-7" />
            </g>
          ))}
          <circle className="spring-flower__eye" r="2.6" />
        </g>
      </g>
    </g>
  );
}

function SpringScene({ effects }) {
  const ref = useRef(null);
  const area = useSkyArea(ref, true);
  const summary = useSummary(); // this month, like the Budget card
  const hidden = useTabHidden();
  const bloom = bloomFor(summary.data);
  const box = branchBox(area);
  const cls = ['spring-sky', `spring-sky--${bloom.stage}`, !effects && 'spring-sky--still', hidden && 'spring-sky--paused'].filter(Boolean);
  return (
    <div ref={ref} className={cls.join(' ')} aria-hidden="true" style={skyAreaVars(area)}>
      {box && (
        <svg className="spring-sky__branch" viewBox={`${VB.x} 0 ${VB.w} ${VB.h}`} style={box}>
          <g className="spring-sway">
            <path className="spring-bark spring-bark--main" d={MAIN} />
            {TWIGS.map((d) => (
              <path key={d} className="spring-bark spring-bark--twig" d={d} />
            ))}
            <path className="spring-bark__hatch" d={HATCH} />
            {LEAF_AT.map(([x, y, r], i) => (
              <g key={`${x},${y}`} transform={`translate(${x} ${y}) rotate(${r})`}>
                <g className={`spring-leaf ${i < bloom.leaves ? '' : 'is-hidden'}`}>
                  <path className="spring-leaf__blade" d="M0,0 C6,-7 16,-7 22,0 C16,7 6,7 0,0 Z" />
                  <path className="spring-leaf__vein" d="M2,0 L19,0" />
                </g>
              </g>
            ))}
            {SPOTS.map((at, i) => (
              <Spot key={`${at[0]},${at[1]}`} at={at} index={i} open={i < bloom.open} />
            ))}
          </g>
          {SPOTS.slice(0, bloom.falling).map(([x, y], i) => (
            <g key={`${x},${y}`} transform={`translate(${x} ${y + 6})`}>
              <g
                className="spring-falling"
                style={{ '--dur': `${9 + ((i * 2.3) % 6)}s`, '--dx': `${40 + ((i * 23) % 70)}px`, animationDelay: `${-i * 1.7}s` }}
              >
                <g className="spring-falling__flutter">
                  <path className="spring-petal" d={SMALL_PETAL} transform="scale(1.6)" />
                </g>
              </g>
            </g>
          ))}
          <g className="spring-butterfly" transform="translate(372 172) scale(1.7)">
            <g className="spring-butterfly__path">
              <path className="spring-wing spring-wing--l" d="M0,0 C-9,-14 -20,-12 -17,-2 C-20,6 -10,10 0,2 Z" />
              <path className="spring-wing spring-wing--r" d="M0,0 C9,-14 20,-12 17,-2 C20,6 10,10 0,2 Z" />
              <path className="spring-butterfly__body" d="M0,-6 L0,6 M0,-6 L-4,-11 M0,-6 L4,-11" />
            </g>
          </g>
        </svg>
      )}
    </div>
  );
}

export default function SpringSky() {
  const { mood, effects } = useMood();
  return mood === 'SPRING' ? <SpringScene effects={effects} /> : null;
}
