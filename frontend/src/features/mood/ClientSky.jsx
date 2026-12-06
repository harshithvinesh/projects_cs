// Behind the client card (F30): a quiet season scene in ink that follows how this client is doing on
// payments (lib/clientWeather.js): calm when all is paid, the weather comes in while money is owed, the
// worst of it once a session is unpaid for over 7 days. Never shows an amount. Still with effects off or
// reduced motion. Demo: docs/design/mood-demos/client-bg.html. Styles: clientSky.css.
import { useMood } from '../../app/useMood';
import './clientSky.css';

const LEAF = 'M0,0 L-1,-6 L-9,-4 L-7,-8 L-12,-13 L-6,-13 L-7,-19 L-2,-15 L0,-23 L2,-15 L7,-19 L6,-13 L12,-13 L7,-8 L9,-4 L1,-6 Z';
const CLOUD = 'M-11,0 C-15,0 -15,-6 -10,-6 C-10,-11 -3,-12 -1,-8 C1,-13 9,-12 9,-6 C14,-7 15,0 10,0 Z';

const Leaf = () => (
  <svg viewBox="-13 -24 26 26" width="100%" height="100%">
    <path fill="currentColor" d={LEAF} />
  </svg>
);
const Cloud = ({ dark }) => (
  <svg viewBox="-16 -14 32 16" width="100%" height="100%">
    <path className={dark ? 'client-sky__cloud-fill--dark' : 'client-sky__cloud-fill'} stroke="currentColor" strokeWidth=".7" d={CLOUD} />
  </svg>
);
const DarkCloud = () => <Cloud dark />;
const Moon = () => (
  <svg viewBox="-10 -10 20 20" width="100%" height="100%">
    <path fill="currentColor" d="M3,-8 A8.5,8.5 0 1 0 8,4 A7,7 0 1 1 3,-8 Z" />
  </svg>
);
const Sun = () => (
  <svg viewBox="-24 -24 48 48" width="100%" height="100%">
    <g className="client-sky__rays" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      {Array.from({ length: 12 }, (_, k) => (
        <path key={k} transform={`rotate(${k * 30})`} d="M0,-15 V-21" />
      ))}
    </g>
    <circle r="10.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);
const Bird = () => (
  <svg viewBox="0 0 20 8" width="100%" height="100%">
    <path d="M0,6 Q5,0 10,5 Q15,0 20,6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
const Bolt = () => (
  <svg viewBox="0 0 12 20" width="100%" height="100%">
    <path fill="currentColor" d="M7,0 L1,11 L5,11 L3,20 L11,7 L7,7 Z" />
  </svg>
);

function seeded(n) {
  let s = n;
  return (a, b) => {
    s = (s * 16807) % 2147483647;
    return a + ((s - 1) / 2147483646) * (b - a);
  };
}
const f1 = (n) => n.toFixed(1);

/** The scene's pieces for one mood and weather: [key, className, style, Art?]. */
function scene(mood, weather) {
  const r = seeded(3);
  const lvl = { calm: 0, owed: 1, late: 2 }[weather];
  const out = [];
  const add = (cls, style, Art) => out.push([out.length, cls, style, Art]);
  if (mood === 'RAINY') {
    const n = [14, 34, 70][lvl];
    const t = [1.6, 1.1, 0.7][lvl];
    for (let k = 0; k < n; k += 1) add(`client-sky__drop${lvl === 2 ? ' client-sky__drop--storm' : ''}`, { left: `${f1(r(0, 110))}%`, '--t': `${(t * r(0.8, 1.2)).toFixed(2)}s`, '--d': `-${r(0, 2).toFixed(2)}s` });
    if (lvl) add(`client-sky__cloud${lvl === 2 ? ' client-sky__cloud--big' : ''}`, { top: 14, right: lvl === 2 ? 30 : 60 }, lvl === 2 ? DarkCloud : Cloud);
    if (lvl === 2) add('client-sky__bolt', {}, Bolt);
  } else if (mood === 'SUNNY') {
    add('client-sky__sun', {}, Sun);
    if (lvl === 0) {
      add('client-sky__bird', { top: 40, right: 110 }, Bird);
      add('client-sky__bird', { top: 58, right: 96, animationDelay: '-.6s' }, Bird);
    }
    if (lvl) add(`client-sky__cloud${lvl === 2 ? ' client-sky__cloud--big' : ''}`, { top: lvl === 2 ? 22 : 40, right: lvl === 2 ? 14 : 4 }, Cloud);
  } else if (mood === 'SPRING') {
    const n = [14, 3, 0][lvl];
    for (let k = 0; k < n; k += 1) add('client-sky__drift client-sky__petal', { left: `${f1(r(0, 100))}%`, '--t': `${f1(r(9, 15))}s`, '--d': `-${f1(r(0, 15))}s`, '--rot': `${r(200, 600).toFixed(0)}deg` });
    if (lvl === 2) add('client-sky__drift client-sky__leaf client-sky__leaf--dry', { left: '60%', '--t': '12s', '--d': '-4s', '--rot': '540deg' }, Leaf);
  } else if (mood === 'AUTUMN') {
    const n = [5, 10, 18][lvl];
    const t = [14, 10, 5][lvl];
    for (let k = 0; k < n; k += 1) add(`client-sky__drift client-sky__leaf${lvl === 2 ? ' client-sky__drift--gust' : ''}`, { left: `${f1(r(-10, 100))}%`, '--t': `${f1(t * r(0.8, 1.2))}s`, '--d': `-${f1(r(0, t))}s`, '--rot': `${r(300, 900).toFixed(0)}deg` }, Leaf);
  } else if (mood === 'WINTER') {
    const n = [20, 45, 90][lvl];
    const t = [12, 9, 4][lvl];
    for (let k = 0; k < n; k += 1) add(`client-sky__flake${lvl === 2 ? ' client-sky__flake--blizzard' : ''}`, { left: `${f1(r(-10, 105))}%`, '--s': `${f1(r(2, 4))}px`, '--t': `${f1(t * r(0.7, 1.3))}s`, '--d': `-${f1(r(0, t))}s` });
  } else if (mood === 'NIGHT') {
    const n = [40, 30, 10][lvl];
    for (let k = 0; k < n; k += 1) add('client-sky__star', { left: `${f1(r(2, 98))}%`, top: `${f1(r(2, 95))}%`, '--t': `${f1(r(1.5, 4))}s`, '--d': `-${f1(r(0, 4))}s` });
    add('client-sky__moon', {}, Moon);
    if (lvl) add(`client-sky__cloud${lvl === 2 ? ' client-sky__cloud--big' : ''}`, { top: lvl === 2 ? 20 : 110, right: lvl === 2 ? 6 : 140 }, Cloud);
  } else {
    for (let k = 0; k < 32; k += 1) add('client-sky__rule', { top: 40 + k * 28 });
    const n = [0, 2, 5][lvl];
    for (let k = 0; k < n; k += 1) add('client-sky__blot', { left: `${f1(r(10, 90))}%`, top: `${f1(r(10, 85))}%`, '--d': `-${f1(r(0, 9))}s` });
  }
  return out;
}

export default function ClientSky({ weather }) {
  const { mood, effects } = useMood();
  return (
    <div className={`client-sky ${effects ? '' : 'client-sky--still'}`} data-weather={weather} aria-hidden="true">
      {scene(mood, weather).map(([key, cls, style, Art]) => (
        <span key={key} className={cls} style={style}>
          {Art && <Art />}
        </span>
      ))}
    </div>
  );
}
