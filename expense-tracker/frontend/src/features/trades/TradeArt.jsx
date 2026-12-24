import { useId } from 'react';
import { useMood } from '../../app/useMood';
import { backdrops } from '../dashboard/loanScenes';
import { Fruit } from './fruit';
import '../dashboard/loans.css';

// The tree's hanging spots, biggest holding first: strong low boughs, then the tips.
const SPOTS = [[232, 134], [146, 140], [240, 56], [138, 64], [106, 120], [276, 110], [192, 42], [163, 98]];
const BASKET = [[424, 183], [466, 181], [445, 170], [407, 190], [483, 189]];

const LEAVES = [
  [122, 127, -50], [128, 133, 160], [160, 146, 20], [172, 147, 190], [176, 109, -80], [150, 82, 70], [146, 76, -60], [156, 92, 150], [135, 58, -20],
  [104, 116, -70], [212, 137, 10], [220, 135, 170], [250, 126, 25], [258, 121, 190], [272, 108, 60], [203, 99, 80], [214, 89, -40], [226, 76, 100],
  [233, 66, -30], [243, 50, 25], [191, 92, -50], [193, 76, 55], [193, 62, -45], [191, 40, -25], [192, 40, 35], [189, 166, 60], [189, 172, -60],
];

const TREE = (
  <>
    <path strokeWidth="5" d="M190 200C185 172 194 150 189 122" />
    <path strokeWidth="3" d="M189 124C187 98 196 74 192 40M189 152C164 148 134 142 104 116M188 118C168 104 150 88 136 58M190 142C216 138 250 130 276 106M191 110C212 98 232 78 243 50" />
    {LEAVES.map(([x, y, r]) => (
      <g key={`${x},${y},${r}`} transform={`translate(${x} ${y}) rotate(${r})`}>
        <path className="la-bg" strokeWidth="1.5" d="M0 0q-9-9 0-23 9 14 0 23Z" />
        <path className="la-line" d="M0 0v-15" />
      </g>
    ))}
  </>
);
const POT = (
  <>
    <path className="la-bg" d="M150 208h80l-9 54h-62Z" />
    <path className="la-tint" d="M143 195h94v14h-94Z" />
    <path className="la-line" d="M158 222q32 8 63 0M161 230q29 7 58 0M164 250q26 6 52 0" />
  </>
);
const HANDLE = <path strokeWidth="3" d="M400 212C404 128 486 128 490 212" />;
const BASKET_FRONT = (
  <>
    <path className="la-bg" d="M396 216h98l-12 46h-74Z" />
    <path className="la-line" d="M400 230h90M403 246h84M412 216l5 46M429 216l3 46M445 216v46M461 216l-3 46M478 216l-5 46" />
    <path className="la-tint" d="M392 207h106v11H392Z" />
    <path className="la-line" d="M400 217l6-9M414 217l6-9M428 217l6-9M442 217l6-9M456 217l6-9M470 217l6-9M484 217l6-9" />
  </>
);

const place = ([x, y], scale) => ({ transform: `translate(${x}px, ${y}px) scale(${scale.toFixed(3)})` });

/** A fruit tree of what you hold (bigger = worth more, coloured in = up), and a basket of what you sold. */
export default function TradeArt({ holdings, label, onPick }) {
  const { mood } = useMood();
  const id = useId();
  const held = holdings.filter((h) => h.heldMilli > 0).slice(0, SPOTS.length); // the server sends the biggest first
  const sold = holdings.filter((h) => h.sold).slice(0, BASKET.length);
  const most = held[0]?.valuePaise || 1;
  const fruit = (h, at, scale, ripe) => (
    <g key={h.id} className="trade-art__fruit" style={place(at, scale)} onClick={() => onPick(h)}>
      <title>{h.name}</title>
      <Fruit kind={h.kind} ripe={ripe} />
    </g>
  );
  return (
    <svg className={`loan-art loan-art--${mood.toLowerCase()} trade-art`} viewBox="0 0 620 270" role="img" aria-label={label}>
      {backdrops[mood](`${id}disc`)}
      <path d="M30 262H590" />
      {TREE}
      {held.map((h, i) => fruit(h, SPOTS[i], 0.8 + 0.75 * Math.sqrt(h.valuePaise / most), h.valuePaise >= h.investedPaise))}
      {POT}
      {HANDLE}
      {sold.map((h, i) => fruit(h, BASKET[i], 1.1, h.bookedPaise >= 0))}
      {BASKET_FRONT}
    </svg>
  );
}
