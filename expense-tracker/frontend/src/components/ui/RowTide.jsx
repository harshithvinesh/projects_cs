// Row hover (F30): the welcome page's tide (features/welcome/Tide.jsx) turned to roll in from the left.
// Two waves in the mood's tint turn the row light, its title flips over, and the season is drawn faintly
// in ink once the tide is in (rain, a small sun, petals, leaves, frost, stars and a moon; nothing on
// Classic). Leaving rolls it back out. Put it as the first child of an element with class "tide-row" and
// give the title "tide-flip". Effects off or reduced motion: the row just turns to the tint.
// Styles: styles/ui.css. Demo: docs/design/mood-demos/row-hover.html.
import { useMood } from '../../app/useMood';

const WAVE = 'M0 0 H88 Q100 12.5 88 25 T 88 50 T 88 75 T 88 100 T 88 125 T 88 150 T 88 175 T 88 200 H0 Z';
const LEAF = 'M0,0 L-1,-6 L-9,-4 L-7,-8 L-12,-13 L-6,-13 L-7,-19 L-2,-15 L0,-23 L2,-15 L7,-19 L6,-13 L12,-13 L7,-8 L9,-4 L1,-6 Z';
const MOON = 'M3,-8 A8.5,8.5 0 1 0 8,4 A7,7 0 1 1 3,-8 Z';

function Wave({ b }) {
  return (
    <span className={`row-tide__wave ${b ? 'row-tide__wave--b' : ''}`}>
      <svg viewBox="0 0 100 200" preserveAspectRatio="none">
        <path d={WAVE} />
      </svg>
    </span>
  );
}

const Leaf = () => (
  <svg viewBox="-13 -24 26 26" width="100%" height="100%">
    <path fill="currentColor" d={LEAF} />
  </svg>
);
const Flake = () => (
  <svg viewBox="-10 -10 20 20" width="100%" height="100%">
    <g stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
      {[0, 60, 120].map((a) => (
        <path key={a} transform={`rotate(${a})`} d="M0,-9 L0,9 M0,-6 l-2.5,-2.5 M0,-6 l2.5,-2.5 M0,6 l-2.5,2.5 M0,6 l2.5,2.5" />
      ))}
    </g>
  </svg>
);
const Moon = () => (
  <svg viewBox="-10 -10 20 20" width="100%" height="100%">
    <path fill="currentColor" d={MOON} />
  </svg>
);
const Sun = () => (
  <svg viewBox="-12 -12 24 24" width="100%" height="100%">
    <g className="row-tide__rays" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <path key={a} transform={`rotate(${a})`} d="M0,-8.5 V-11" />
      ))}
    </g>
    <circle r="5.5" fill="currentColor" />
  </svg>
);

/** A small seeded random, so a row's pieces sit in the same places on every hover. */
function seeded(key) {
  let s = 7;
  for (const ch of String(key)) s = (s * 31 + ch.charCodeAt(0)) % 2147483647;
  s = s || 1;
  return (a, b) => {
    s = (s * 16807) % 2147483647;
    return a + ((s - 1) / 2147483646) * (b - a);
  };
}

/** The season's pieces: [kind, left %, top %, from, to, delay ms, opacity]. */
function pieces(mood, key) {
  const r = seeded(key);
  const at = (x) => Math.round(x * 4.2); // further right lands later: left to right
  const out = [];
  if (mood === 'RAINY')
    for (let k = 0; k < 26; k += 1) {
      const x = r(2, 98);
      out.push(['rain', x, r(-10, 80), 'translate(-6px,-14px) rotate(18deg)', 'translate(0,0) rotate(18deg)', at(x), r(0.6, 0.95)]);
    }
  if (mood === 'SUNNY') out.push(['sun', 50, 50, 'translate(0,16px) scale(.6)', 'translate(0,0) scale(1)', 380, 2]);
  if (mood === 'SPRING')
    for (let k = 0; k < 12; k += 1) {
      const x = r(4, 96);
      out.push(['petal', x, r(10, 80), `translate(-60px,${r(-10, 10).toFixed(1)}px)`, `translate(0,0) rotate(${r(90, 280).toFixed(0)}deg)`, at(x), r(0.55, 0.9)]);
    }
  if (mood === 'AUTUMN')
    for (let k = 0; k < 7; k += 1) {
      const x = r(6, 94);
      out.push(['leaf', x, r(5, 65), 'translate(-70px,-8px)', `translate(0,0) rotate(${r(120, 340).toFixed(0)}deg)`, at(x), r(0.5, 0.85)]);
    }
  if (mood === 'WINTER')
    for (let k = 0; k < 9; k += 1) {
      const x = r(3, 96);
      out.push(['flake', x, r(8, 78), 'scale(0)', `scale(${r(0.7, 1.2).toFixed(2)}) rotate(60deg)`, at(x) + 80, r(0.4, 0.8)]);
    }
  if (mood === 'NIGHT') {
    for (let k = 0; k < 16; k += 1) {
      const x = r(3, 90);
      out.push(['star', x, r(10, 85), 'scale(0)', 'scale(1)', at(x) + 60, r(0.35, 0.9)]);
    }
    out.push(['moon', 95, 18, 'translate(0,14px)', 'translate(0,0)', 420, 1]);
  }
  return out;
}

const ART = { leaf: Leaf, flake: Flake, moon: Moon, sun: Sun };

export default function RowTide({ seed }) {
  const { mood, effects } = useMood();
  return (
    <span className={`row-tide ${effects ? '' : 'row-tide--still'}`} aria-hidden="true">
      <Wave />
      <Wave b />
      {effects &&
        pieces(mood, seed).map(([kind, x, y, from, to, d, o], i) => {
          const Art = ART[kind];
          return (
            <span
              key={i}
              className={`row-tide__p row-tide__${kind}`}
              style={{ left: `${x}%`, top: `${y}%`, '--from': from, '--to': to, '--d': `${d}ms`, '--o': o.toFixed(2) }}
            >
              {Art && <Art />}
            </span>
          );
        })}
    </span>
  );
}
