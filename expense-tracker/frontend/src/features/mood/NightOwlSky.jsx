// Night owl sky (spec: docs/superpowers/specs/2026-12-06-night-owl-design.md). On the Night owl mood, an
// ink owl on a branch beside the Overview's welcome text keeps watch over late-night buys: each one in the
// last 30 days (22:00 to 04:00 India time) is a moth round the paper lantern, and the owl reacts to how many
// there are (nightWatch in lib/nightOwl.js). Time of day from the Summer sky's clock: by night the moon in
// its real phase, the lantern lit in Night owl's tint and the moths flying; by day the owl sleeps.
import { useEffect, useId, useRef, useState } from 'react';
import { useMood } from '../../app/useMood';
import { MAX_MOTHS, VIEW, nightWatch, owlBox, owlScene } from '../../lib/nightOwl';
import { skyAt } from '../../lib/sky';
import { skyNow } from '../../lib/skyClock';
import { useSpendTimes } from '../dashboard/useDashboard';
import { skyAreaVars, useSkyArea, useTabHidden } from './useSkyArea';
import './night.css';

const f = (n) => Number(n.toFixed(1));
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** The moon's lit part for a phase (0 new, 0.5 full) as a path over a disc of radius r. */
function moonLit(r, phase) {
  const waxing = phase < 0.5;
  const k = Math.cos(phase * 2 * Math.PI); // 1 at new, -1 at full
  const rx = f(Math.abs(k) * r);
  const side = waxing ? 1 : 0;
  return `M0,${-r}A${r},${r} 0 0 ${side} 0,${r}A${rx},${r} 0 0 ${k > 0 ? 1 - side : side} 0,${-r}Z`;
}
const STARS = [[44, 40, 3], [150, 30, 2.4], [64, 100, 2.2], [262, 40, 3], [318, 70, 2.4], [140, 84, 2], [24, 150, 2.4], [300, 120, 2]];
const star = (x, y, s) =>
  `M${x},${y - s}L${f(x + s * 0.27)},${f(y - s * 0.27)}L${x + s},${y}L${f(x + s * 0.27)},${f(y + s * 0.27)}L${x},${y + s}L${f(x - s * 0.27)},${f(y + s * 0.27)}L${x - s},${y}L${f(x - s * 0.27)},${f(y - s * 0.27)}Z`;

// ----- the branch, from the right edge to a tip on the left, with a twig and two leaves -----
const BRANCH = 'M368,166C320,163 262,170 214,167C170,164 140,160 112,148C134,164 160,172 196,175C250,179 310,176 368,180Z';
const BARK = (() => {
  const rand = rng(7);
  let d = '';
  for (let x = 130; x < 360; x += 9 + rand() * 6) {
    const y = 168 + (x < 200 ? (x - 200) * 0.06 : 0) + rand() * 4;
    d += `M${f(x)},${f(y)}l${f(5 + rand() * 6)},0.6`;
  }
  return d;
})();
const TWIG = 'M150,163C142,152 140,144 128,134M138,145l-8,-2';
const LEAF = 'M0,0C5,-6 14,-6 18,0C14,6 5,6 0,0Z';
const SMALL_LEAF = 'M0,0C4,-5 11,-5 14,0C11,5 4,5 0,0Z';

// ----- the lantern, hanging from the branch at x 300 -----
const LANTERN = { x: 300, y: 211 };
const LANTERN_RIBS = 'M300,195V227M293,197C288,206 288,216 293,225M307,197C312,206 312,216 307,225M288,205H312M287,213H313M288,221H312';

// ----- moths: resting on the branch by day, flying round the lantern by night -----
const REST = [[244, 168], [258, 170], [326, 170], [272, 170], [340, 171], [232, 168]];
const FLY = [[24, 5.5, 0], [30, 7, 120], [20, 4.6, 240], [34, 8.4, 60], [27, 6.2, 190], [38, 9.5, 300]]; // radius, seconds a lap, start angle
const MOTH_WINGS = 'M0,0C-6,-6 -9,-1 -7,3C-5,5 -2,3 0,1ZM0,0C6,-6 9,-1 7,3C5,5 2,3 0,1Z';
const MOTH_HIND = 'M0,1C-4,4 -4,7 -1,6ZM0,1C4,4 4,7 1,6Z';
const MOTH_BODY = 'M0,-2V5M0,-2l-2,-3M0,-2l2,-3';
if (REST.length !== MAX_MOTHS || FLY.length !== MAX_MOTHS) throw new Error('Night owl sky: drawing and moth counts differ');

// ----- the owl, perched at x 205 -----
const TAIL = 'M198,162L194,186L205,180L216,186L212,162Z';
const TAIL_LINES = 'M200,170l-2,10M205,170v8M210,170l2,10';
const BODY = 'M205,84C232,84 241,104 239,124C237,150 227,167 205,169C183,167 173,150 171,124C169,104 178,84 205,84Z';
const CHEST = (() => {
  let d = '';
  for (let row = 0, y = 131; y < 162; y += 6.5, row += 1) {
    for (let x = 189 + (row % 2) * 4; x < 222; x += 8) d += `M${x - 3},${f(y)}q3,3.4 6,0`;
  }
  return d;
})();
const wing = (mirror) => {
  const X = (x) => (mirror ? 410 - x : x);
  return `M${X(176)},112C${X(167)},132 ${X(170)},154 ${X(188)},166C${X(185)},148 ${X(183)},130 ${X(185)},114Z`;
};
const WING_HATCH = (() => {
  let d = '';
  for (let y = 122; y < 160; y += 5) d += `M${f(176 + (y - 122) * 0.12)},${y}l5,3M${f(234 - (y - 122) * 0.12)},${y}l-5,3`;
  return d;
})();
const FEET = 'M196,166l-3,7M199,167l0,8M202,166l3,7M208,166l-3,7M211,167l0,8M214,166l3,7';
const FACE = 'M205,99C198,92 179,94 179,110C179,125 196,129 205,122C214,129 231,125 231,110C231,94 212,92 205,99Z';
const FACE_RAYS = (() => {
  let d = '';
  for (let k = 0; k < 7; k += 1) {
    const a = (k / 7) * Math.PI * 2;
    for (const cx of [193, 217]) d += `M${f(cx + Math.cos(a) * 10)},${f(110 + Math.sin(a) * 10)}l${f(Math.cos(a) * 3)},${f(Math.sin(a) * 3)}`;
  }
  return d;
})();
const EYES = [193, 217];
const BEAK = 'M205,114l-3.6,3.6l3.6,7l3.6,-7Z';

function NightScene({ effects }) {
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

  const spend = useSpendTimes(); // the When you spend heatmap's expense times, last 90 days
  const scene = owlScene({ sky: skyAt(now), watch: spend.data ? nightWatch(spend.data, now) : null });
  const box = owlBox(area);
  const cls = [
    'night-sky',
    `night-sky--${scene.light}`,
    `night-sky--${scene.watch}`,
    scene.hoo && 'night-sky--hoo',
    !effects && 'night-sky--still',
    hidden && 'night-sky--paused',
  ].filter(Boolean);
  const glow = `${ids}glow`;

  return (
    <div ref={ref} className={cls.join(' ')} aria-hidden="true" style={skyAreaVars(area)}>
      {box && (
        <svg className="night-sky__drawing" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} style={box}>
          <defs>
            <radialGradient id={glow}>
              <stop className="night-glow__stop" offset="0" stopOpacity="0.9" />
              <stop className="night-glow__stop" offset="0.45" stopOpacity="0.35" />
              <stop className="night-glow__stop" offset="1" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* moon in its real phase, stars */}
          <g className="night-moon" transform="translate(96 58)">
            <circle className="night-moon__dark" r="20" />
            <path className="night-moon__lit" d={moonLit(20, scene.moonPhase)} />
          </g>
          {STARS.map(([x, y, s], i) => (
            <path key={`${x},${y}`} className="night-star" style={{ animationDelay: `${-i * 0.6}s` }} d={star(x, y, s)} />
          ))}

          {/* the lantern */}
          <g className="night-lantern">
            <circle className="night-glow" cx={LANTERN.x} cy={LANTERN.y} r="46" fill={`url(#${glow})`} />
            <path className="night-ink night-ink--thin" d="M300,173V192" />
            <rect className="night-paper" x="293" y="191" width="14" height="4" rx="1" />
            <ellipse className="night-lantern__paper" cx={LANTERN.x} cy={LANTERN.y} rx="13" ry="16" />
            <path className="night-ink night-ink--thin" d={LANTERN_RIBS} />
            <rect className="night-paper" x="294" y="226" width="12" height="3" rx="1" />
            <path className="night-ink night-ink--thin" d="M300,229v7M298,236l2,5l2,-5" />
          </g>

          {/* the branch */}
          <path className="night-paper" d={BRANCH} />
          <path className="night-hatch" d={BARK} />
          <path className="night-ink" d={TWIG} />
          <g transform="translate(128 134) rotate(-130)">
            <path className="night-paper night-paper--thin" d={LEAF} />
            <path className="night-hatch" d="M1,0H15" />
          </g>
          <path className="night-paper night-paper--thin" transform="translate(130 143) rotate(190)" d={SMALL_LEAF} />

          {/* moths */}
          {FLY.map(([r, dur, angle], i) => {
            const [rx, ry] = REST[i];
            return (
              <g key={rx} className={`night-moth ${i < scene.moths ? '' : 'is-off'}`}>
                <g className="night-moth__rest" transform={`translate(${rx} ${ry - 4}) scale(0.8)`}>
                  <path className="night-moth__wing" d={MOTH_WINGS} />
                  <path className="night-moth__wing" d={MOTH_HIND} />
                  <path className="night-ink night-ink--thin" d={MOTH_BODY} />
                </g>
                <g className="night-moth__fly">
                  <g className="night-moth__orbit" style={{ '--dur': `${dur}s`, '--angle': `${angle}deg`, animationDelay: `${f((-dur * angle) / 360)}s` }}>
                    <g className="night-moth__bob" style={{ animationDelay: `${-i * 0.4}s` }}>
                      <g transform={`translate(${LANTERN.x + r} 206) rotate(${i % 2 ? 20 : -20})`}>
                        <g className="night-moth__flap">
                          <path className="night-moth__wing" d={MOTH_WINGS} />
                          <path className="night-moth__wing" d={MOTH_HIND} />
                        </g>
                        <path className="night-ink night-ink--thin" d={MOTH_BODY} />
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            );
          })}

          {/* the owl */}
          <g className="night-owl">
            <path className="night-paper" d={TAIL} />
            <path className="night-ink night-ink--thin" d={TAIL_LINES} />
            <path className="night-paper" d={BODY} />
            <path className="night-ink night-ink--thin" d={CHEST} />
            <path className="night-paper" d={wing(false)} />
            <path className="night-paper" d={wing(true)} />
            <path className="night-hatch" d={WING_HATCH} />
            <path className="night-ink" d={FEET} />
            <g className="night-owl__head">
              <g className="night-owl__tufts">
                <path className="night-paper" d="M180,96L174,74L193,88Z" />
                <path className="night-paper" d="M230,96L236,74L217,88Z" />
              </g>
              <path className="night-owl__crown" d="M205,84C223,84 233,92 236,104C232,90 178,90 174,104C177,92 187,84 205,84Z" />
              <path className="night-paper night-paper--thin" d={FACE} />
              <path className="night-hatch" d={FACE_RAYS} />
              {EYES.map((cx) => (
                <g key={cx}>
                  <g className="night-owl__eye">
                    <circle className="night-paper" cx={cx} cy="110" r="7.5" />
                    <g className="night-owl__pupil">
                      <circle className="night-solid" cx={cx} cy="110.5" r="3.8" />
                      <circle className="night-hole" cx={cx + 1.3} cy="109" r="1.1" />
                    </g>
                    <path className="night-owl__lid" d={`M${cx - 7.5},110A7.5,7.5 0 0 1 ${cx + 7.5},110Q${cx},113 ${cx - 7.5},110Z`} />
                  </g>
                  <path className="night-ink night-owl__shut" d={`M${cx - 6},109q6,5 12,0`} />
                </g>
              ))}
              <path className="night-solid" d={BEAK} />
            </g>
          </g>

          {/* asleep by day; hoo for a buy tonight */}
          <g className="night-zzz">
            <text x="232" y="88" fontSize="13">z</text>
            <text x="238" y="80" fontSize="10" style={{ animationDelay: '1.5s' }}>z</text>
            <text x="226" y="84" fontSize="9" style={{ animationDelay: '3s' }}>z</text>
          </g>
          <text className="night-hoo" x="242" y="96">hoo</text>
          <text className="night-hoo" x="256" y="84" style={{ animationDelay: '0.5s' }}>hoo</text>
        </svg>
      )}
    </div>
  );
}

export default function NightOwlSky() {
  const { mood, effects } = useMood();
  return mood === 'NIGHT' ? <NightScene effects={effects} /> : null;
}
