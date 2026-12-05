// Classic window (spec: docs/superpowers/specs/2026-12-05-classic-window-design.md). On the Classic mood, an
// ink-drawn window beside the Overview's welcome text brings the three skies together: the light outside
// follows India time (Summer sky), the weather follows the budget (Rainy sky) and the plant on the sill
// follows saved ÷ earned (Spring sky). Ink and paper only; the storm's bolt is the one red thing.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useMood } from '../../app/useMood';
import { bloomFor } from '../../lib/bloom';
import { GLASS, PLANT_FLOWERS, PLANT_LEAVES, VIEW, windowBox, windowScene } from '../../lib/classicWindow';
import { BACK, FRONT, cloudCreases, cloudHatching, cloudOutline } from '../../lib/inkCloud';
import { skyAt } from '../../lib/sky';
import { skyNow } from '../../lib/skyClock';
import { useSummary } from '../dashboard/useDashboard';
import { useWeather } from '../dashboard/useWeather';
import { skyAreaVars, useSkyArea, useTabHidden } from './useSkyArea';
import './classic.css';

const f = (n) => Number(n.toFixed(1));
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Short horizontal pen strokes in a band, thinning out toward the top. */
function bandHatching(x0, x1, base, reach, gap, seed) {
  const rand = rng(seed);
  let d = '';
  for (let y = base + 3; y > base - reach; y -= gap) {
    const t = (base + 3 - y) / (reach + 3);
    for (let x = x0 + 4; x < x1 - 4; ) {
      const len = 4 + rand() * 9;
      if (rand() < 0.85 - t * 0.8) d += `M${f(x)},${f(y)}l${f(len)},0`;
      x += len + 3 + rand() * 6;
    }
  }
  return d;
}

const { x0: GX0, x1: GX1, y0: GY0, y1: GY1 } = GLASS;
const GW = GX1 - GX0;
const GH = GY1 - GY0;

// ----- the ink sun (Rainy's ink sun: disc, 22 rays long and short, hatched lower right) -----
const SUN_R = 17;
const RAYS = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2;
  const r0 = SUN_R + 4;
  const r1 = SUN_R + (i % 2 === 0 ? 15 : 9);
  const p = (rad, ang) => `${f(Math.cos(ang) * rad)},${f(Math.sin(ang) * rad)}`;
  return `M${p(r0, a - 0.09)}L${p(r1, a)}L${p(r0, a + 0.09)}Z`;
});
const SUN_HATCH = (() => {
  let d = '';
  for (let y = -SUN_R * 0.1; y < SUN_R; y += 4.5) {
    const half = Math.sqrt(Math.max(0, SUN_R * SUN_R - y * y));
    d += `M${f(half * 0.05 + y * 0.4)},${f(y)}l${f(half * 0.8)},0`;
  }
  return d;
})();

/** The moon's lit part for a phase (0 new, 0.5 full) as a path over a disc of radius r. */
function moonLit(r, phase) {
  const waxing = phase < 0.5;
  const k = Math.cos(phase * 2 * Math.PI); // 1 at new, -1 at full
  const rx = f(Math.abs(k) * r);
  const side = waxing ? 1 : 0;
  return `M0,${-r}A${r},${r} 0 0 ${side} 0,${r}A${rx},${r} 0 0 ${k > 0 ? 1 - side : side} 0,${-r}Z`;
}
const STARS = [[140, 46], [176, 38], [262, 44], [300, 64], [238, 84], [150, 88], [306, 36]];
const star = (x, y) => `M${x},${y - 3}L${x + 0.8},${y - 0.8}L${x + 3},${y}L${x + 0.8},${y + 0.8}L${x},${y + 3}L${x - 0.8},${y + 0.8}L${x - 3},${y}L${x - 0.8},${y - 0.8}Z`;

// ----- rooftops on the skyline: flat roofs, a water tank, a dish, a tree -----
const ROOF = `H140V150H168V160H186V142H214V162H236V154H262V146H292V158H${GX1}`;
const ROOF_BITS = 'M192,142v-8h10v8M190,134h14M270,146v-6M266,140q4,-6 9,-1M146,150v-5h6v5M300,158q-4,-14 6,-18q10,4 6,18';
const WINDOWS = [[140, 168, 150], [186, 214, 142], [236, 262, 154], [262, 292, 146]]
  .map(([a, b, y]) => {
    let d = '';
    for (let x = a + 5; x < b - 3; x += 7) d += `M${x},${y + 6}v5h3v-5Z`;
    return d;
  })
  .join('');
const ROOF_HATCH = bandHatching(GX0, GX1, 196, 24, 5, 3);

// ----- clouds (the Rainy sky's ink clouds, in their 200-wide box) -----
const BIG = { pts: BACK, d: cloudOutline(BACK), creases: cloudCreases(BACK), x: 166, y: 12, s: 0.62, seed: 7 };
const SMALL = { pts: FRONT, d: cloudOutline(FRONT), creases: cloudCreases(FRONT), x: 252, y: 46, s: 0.36, seed: 11 };
const BOLT = 'M222,86L212,108L220,108L210,130L230,102L222,102L230,86Z';
const RAIN = (() => {
  const rand = rng(17);
  return Array.from({ length: 46 }, (_, i) => ({
    x: f(GX0 + rand() * (GW + 30)),
    y: f(70 + rand() * 30),
    dur: f(0.7 + rand() * 0.5),
    delay: f(-rand()),
    heavy: i >= 26,
  }));
})();
const DROPS = (() => {
  const rand = rng(29);
  return Array.from({ length: 9 }, () => ({
    x: f(GX0 + 8 + rand() * (GW - 16)),
    y: f(GY0 + 8 + rand() * 70),
    dur: f(4 + rand() * 4),
    delay: f(-rand() * 6),
  }));
})();

// ----- the frame, sill and curtain -----
const FRAME = `M104,14H334V208H104ZM${GX0},${GY0}H${GX1}V${GY1}H${GX0}Z`;
const FRAME_HATCH = (() => {
  let d = '';
  for (let y = GY0 + 3; y < GY1; y += 5) d += `M${GX1 + 3},${y}l6,4`;
  for (let x = GX0 + 2; x < GX1 + 8; x += 5) d += `M${x},${GY1 + 3}l5,6`;
  return d;
})();
const SILL_HATCH = Array.from({ length: 39 }, (_, i) => `M${104 + i * 6},214l4,5`).join('');
const CURTAIN = 'M100,10C104,40 102,70 112,112C118,140 108,170 98,206L88,206C92,170 96,140 94,110C92,70 96,40 92,10Z';
const CURTAIN_FOLDS = 'M98,14C100,50 100,80 105,112M95,120C96,150 94,176 92,204M102,122C102,150 100,178 96,204';

// ----- the plant on the sill -----
const PX = 296;
const PB = 207;
const POT_HATCH = Array.from({ length: 6 }, (_, i) => `M${PX + 4},${PB - 22 + i * 4}l7,0`).join('');
const STICK = `M${PX},${PB - 30}C${PX + 1},${PB - 48} ${PX - 2},${PB - 58} ${PX + 1},${PB - 70}M${PX},${PB - 52}l-7,-7M${PX},${PB - 44}l6,-5`;
const STEM = `M${PX},${PB - 30}C${PX + 2},${PB - 52} ${PX - 3},${PB - 70} ${PX + 1},${PB - 92}M${PX},${PB - 64}C${PX - 8},${PB - 70} ${PX - 14},${PB - 74} ${PX - 18},${PB - 84}M${PX},${PB - 56}C${PX + 8},${PB - 62} ${PX + 14},${PB - 64} ${PX + 19},${PB - 74}`;
// [x, y, angle], in the order they grow
const LEAVES = [[PX, PB - 40, 140], [PX, PB - 46, 35], [PX - 1, PB - 60, 150], [PX + 1, PB - 68, 40], [PX - 10, PB - 76, 130], [PX + 12, PB - 66, 55], [PX, PB - 80, 160]];
// [x, y, radius], in the order they open
const FLOWERS = [[PX + 1, PB - 94, 7], [PX - 19, PB - 86, 5.5], [PX + 20, PB - 76, 6]];
if (LEAVES.length !== PLANT_LEAVES || FLOWERS.length !== PLANT_FLOWERS) throw new Error('Classic window: drawing and plant counts differ');

function Cloud({ c, px, stormy, clip }) {
  const hatch = useMemo(() => cloudHatching(px, c.seed, stormy ? 60 : 30), [px, c.seed, stormy]);
  return (
    <g transform={`translate(${c.x} ${c.y}) scale(${c.s})`}>
      <clipPath id={clip}>
        <path d={c.d} />
      </clipPath>
      <path className="classic-cloud" d={c.d} vectorEffect="non-scaling-stroke" />
      <path className="classic-hatch" d={hatch} clipPath={`url(#${clip})`} vectorEffect="non-scaling-stroke" />
      <path className="classic-cloud__crease" d={c.creases} vectorEffect="non-scaling-stroke" />
    </g>
  );
}

function ClassicScene({ effects }) {
  const ref = useRef(null);
  const area = useSkyArea(ref, true);
  const hidden = useTabHidden();
  const ids = useId();
  const [now, setNow] = useState(skyNow);
  useEffect(() => {
    const tick = () => setNow(skyNow());
    const id = setInterval(tick, 60000);
    const onVisibility = () => !document.hidden && tick();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const step = useWeather();
  const summary = useSummary(); // this month, like the Budget card
  const scene = windowScene({ sky: skyAt(now), step, bloom: summary.data ? bloomFor(summary.data) : null });
  const box = windowBox(area);
  const px = box ? box.width : 300;
  const { plant, weather } = scene;
  const cls = [
    'classic-sky',
    `classic-sky--${scene.light}`,
    `classic-sky--${weather}`,
    `classic-sky--${plant.stage}`,
    !effects && 'classic-sky--still',
    hidden && 'classic-sky--paused',
  ].filter(Boolean);
  const glass = `${ids}glass`;

  return (
    <div ref={ref} className={cls.join(' ')} aria-hidden="true" style={skyAreaVars(area)}>
      {box && (
        <svg className="classic-sky__window" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} style={box}>
          <defs>
            <clipPath id={glass}>
              <rect x={GX0} y={GY0} width={GW} height={GH} rx="2" />
            </clipPath>
          </defs>

          {/* the view outside */}
          <g clipPath={`url(#${glass})`}>
            <rect className="classic-pane" x={GX0} y={GY0} width={GW} height={GH} />
            <g className="classic-stars">
              {STARS.map(([x, y], i) => (
                <path key={x} className="classic-star" style={{ animationDelay: `${-i * 0.5}s` }} d={star(x, y)} />
              ))}
            </g>
            <g className="classic-body" style={{ transform: `translate(${scene.at.x}px, ${scene.at.y}px) scale(${scene.at.scale})` }}>
              {scene.body === 'sun' ? (
                <g className="classic-sun">
                  <g className="classic-sun__rays">
                    {RAYS.map((d) => (
                      <path key={d} className="classic-ray" d={d} />
                    ))}
                  </g>
                  <circle className="classic-sun__disc" r={SUN_R} />
                  <clipPath id={`${ids}sun`}>
                    <circle r={SUN_R} />
                  </clipPath>
                  <path className="classic-hatch" clipPath={`url(#${ids}sun)`} d={SUN_HATCH} />
                </g>
              ) : (
                <g className="classic-moon">
                  <circle className="classic-moon__dark" r="12" />
                  <path className="classic-moon__lit" d={moonLit(12, scene.moonPhase)} />
                </g>
              )}
            </g>
            <path className="classic-roofs" d={`M${GX0},170${ROOF}V200H${GX0}Z`} />
            <path className="classic-ink" d={`M${GX0},170${ROOF}`} />
            <path className="classic-ink classic-ink--thin" d={ROOF_BITS + WINDOWS} />
            <path className="classic-hatch" d={ROOF_HATCH} />
            <g className="classic-cloud-big">
              <g className="classic-drift classic-drift--a">
                <Cloud c={BIG} px={(px * BIG.s * 200) / VIEW.w} stormy={weather === 'storm'} clip={`${ids}big`} />
              </g>
            </g>
            <g className="classic-cloud-small">
              <g className="classic-drift classic-drift--b">
                <Cloud c={SMALL} px={(px * SMALL.s * 200) / VIEW.w} stormy={weather === 'storm'} clip={`${ids}small`} />
              </g>
            </g>
            <path className="classic-bolt" d={BOLT} />
            <g className="classic-rain">
              {RAIN.map((r) => (
                <line
                  key={`${r.x},${r.y}`}
                  className={r.heavy ? 'classic-rain__heavy' : undefined}
                  x1={r.x}
                  y1={r.y}
                  x2={f(r.x - 3)}
                  y2={f(r.y + 9)}
                  style={{ '--dur': `${r.dur}s`, animationDelay: `${r.delay}s` }}
                />
              ))}
            </g>
          </g>

          {/* the glass: glints and drops running down */}
          <path className="classic-glint" d="M128,60l22,-26M134,66l10,-12M236,178l20,-24" />
          {DROPS.map((d, i) => (
            <path
              key={`${d.x},${d.y}`}
              className={`classic-drop ${i < 4 ? 'classic-drop--keep' : ''}`}
              style={{ '--dur': `${d.dur}s`, animationDelay: `${d.delay}s` }}
              d={`M${d.x},${d.y}q2.4,4 0,6q-2.4,-2 0,-6Z`}
            />
          ))}

          {/* frame, cross bars, sill */}
          <path className="classic-frame" fillRule="evenodd" d={FRAME} />
          <rect className="classic-frame" x="216" y={GY0} width="6" height={GH} />
          <rect className="classic-frame" x={GX0} y="97" width={GW} height="6" />
          <path className="classic-hatch" d={FRAME_HATCH} />
          <path className="classic-frame" d="M92,208H346L340,220H98Z" />
          <path className="classic-hatch" d={SILL_HATCH} />
          <path className="classic-ink classic-ink--thin" d="M116,220v8l10,-8M322,220v8l-10,-8" />

          {/* the curtain, tied back on the left */}
          <path className="classic-ink" d="M94,10H190" />
          <circle className="classic-frame" cx="94" cy="10" r="3" />
          <g className="classic-curtain">
            <path className="classic-frame" d={CURTAIN} />
            <path className="classic-ink classic-ink--thin" d={CURTAIN_FOLDS} />
            <path className="classic-ink" d="M94,108q8,2 16,0" />
          </g>

          {/* the pot and the plant */}
          <path className="classic-frame" d={`M${PX - 15},${PB - 26}H${PX + 15}L${PX + 11},${PB}H${PX - 11}Z`} />
          <path className="classic-frame" d={`M${PX - 17},${PB - 30}H${PX + 17}V${PB - 25}H${PX - 17}Z`} />
          <path className="classic-hatch" d={POT_HATCH} />
          <g className="classic-plant">
            <path className={`classic-stem classic-grow ${plant.stage === 'bare' ? '' : 'is-off'}`} d={STICK} />
            <path className={`classic-stem classic-grow ${plant.stage === 'bare' ? 'is-off' : ''}`} d={STEM} />
            {LEAVES.map(([x, y, a], i) => (
              <g key={`${x},${y}`} transform={`translate(${x} ${y}) rotate(${a})`}>
                <g className={`classic-grow classic-grow--leaf ${i < plant.leaves ? '' : 'is-off'}`} style={{ transitionDelay: `${i * 70}ms` }}>
                  <path className="classic-leaf" d="M0,0C5,-6 14,-6 18,0C14,6 5,6 0,0Z" />
                  <path className="classic-leaf__vein" d="M1,0H15" />
                </g>
              </g>
            ))}
            {FLOWERS.map(([x, y, r], i) => {
              const open = i < plant.flowers;
              const bud = !open && i < plant.flowers + plant.buds;
              return (
                <g key={`${x},${y}`} transform={`translate(${x} ${y})`}>
                  <circle className={`classic-bud classic-grow ${bud ? '' : 'is-off'}`} r="2.6" />
                  <g className={`classic-grow classic-grow--flower ${open ? '' : 'is-off'}`}>
                    {[0, 72, 144, 216, 288].map((rot) => (
                      <ellipse key={rot} className="classic-petal" cy={-r} rx={f(r * 0.62)} ry={r} transform={`rotate(${rot})`} />
                    ))}
                    <circle className="classic-petal__eye" r={f(r * 0.38)} />
                  </g>
                </g>
              );
            })}
          </g>
          {plant.falling &&
            [0, 1].map((i) => (
              <ellipse key={i} className="classic-petal classic-falling" style={{ animationDelay: `${-i * 3}s` }} cx={PX - 4 + i * 14} cy={PB - 84 + i * 8} rx="2.6" ry="3.6" />
            ))}
        </svg>
      )}
    </div>
  );
}

export default function ClassicSky() {
  const { mood, effects } = useMood();
  return mood === 'CLASSIC' ? <ClassicScene effects={effects} /> : null;
}
