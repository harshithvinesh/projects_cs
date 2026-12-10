// The drawings inside the folded features (520 × 252). Made-up names and amounts.
// `.fold-slide` moves into place while its page unfolds; --by is how far it travels.
import { PIG } from './sea/pig';

const slide = (by) => ({ className: 'fold-slide', style: { '--by': `${by}px` } });

// Shared once per page: the hatching and the budget tank's outlines.
export function FoldDefs() {
  return (
    <svg width="0" height="0" className="folds__defs" aria-hidden="true">
      <defs>
        <pattern id="fold-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <path d="M0 0V9" stroke="#0a0a0a" strokeWidth="3" />
        </pattern>
        <clipPath id="fold-tank">
          <rect x="4" y="62" width="512" height="116" rx="22" />
        </clipPath>
        <clipPath id="fold-spent">
          <rect x="-10" y="62" width="250" height="116" />
        </clipPath>
      </defs>
    </svg>
  );
}

export function ClientsArt() {
  return (
    <>
      <g {...slide(60)}>
        <rect className="ln" x="4" y="6" width="512" height="58" rx="12" />
        <text x="24" y="42">Meera</text>
        <text x="218" y="42" fontWeight="500">₹3,000</text>
        <text x="494" y="42" textAnchor="end" className="it">paid</text>
      </g>
      <g {...slide(130)}>
        <rect className="ln" x="4" y="78" width="512" height="58" rx="12" />
        <text x="24" y="114">Kavya</text>
        <text x="218" y="114" fontWeight="500">₹6,500</text>
        <rect className="pop" x="356" y="88" width="148" height="38" rx="19" />
        <text x="430" y="114" className="inv mid" fontWeight="500">9 days late</text>
      </g>
      <g {...slide(220)}>
        <path className="fg" d="M130 160H500a16 16 0 0 1 16 16V232a16 16 0 0 1-16 16H130a16 16 0 0 1-16-16V176a16 16 0 0 1 16-16ZM470 162 486 144 494 162Z" />
        <text x="136" y="198" className="inv">Hi Kavya, a small reminder about</text>
        <text x="136" y="226" className="inv">the ₹6,500 for our last session.</text>
      </g>
    </>
  );
}

const WAVE = `M-100 16${'q20 -9 40 0t40 0'.repeat(9)}V130H-100Z`;
export function BudgetArt() {
  return (
    <>
      <g clipPath="url(#fold-tank)">
        <g {...slide(-520)}>
          <rect x="240" y="62" width="142" height="116" fill="url(#fold-hatch)" />
          <path className="ln" d="M382 62V178" />
          <g clipPath="url(#fold-spent)">
            <g transform="translate(-10 62)">
              <path className="fg fold-lap" d={WAVE} />
            </g>
          </g>
        </g>
      </g>
      <rect className="ln" x="4" y="62" width="512" height="116" rx="22" />
      <text x="8" y="42">Spent ₹19,200</text>
      <text x="250" y="212">Bills due ₹10,800</text>
      <text x="512" y="42" textAnchor="end" fontWeight="600">₹10,000 left</text>
    </>
  );
}

export function PaperBoat() {
  return (
    <>
      <path className="boat" d="M-15 0 0-29 15 0Z" />
      <path className="boat" d="M-37-9-12 0 0-3 12 0 37-9 22 15H-22Z" />
      <path className="crease" d="M-12 0 0 15 12 0M0-29V-3" />
    </>
  );
}

export function TakeHomeArt() {
  return (
    <>
      <path className="ln" d="M20 190H500" strokeDasharray="2 10" />
      {[216, 282, 348, 414].map((x, n) => (
        <circle key={x} className={n ? 'ln hollow' : 'pop'} cx={x} cy="190" r="9" />
      ))}
      <path className="ln" d="M478 190V74" />
      <path className="pop" d="M478 74 420 94 478 116Z" />
      <g {...slide(-120)}>
        <g transform="translate(112 168) scale(1.9)">
          <g className="fold-bob">
            <PaperBoat />
          </g>
        </g>
      </g>
      <text x="498" y="50" textAnchor="end" fontWeight="600">Keep ₹60,000</text>
      <text x="315" y="236" className="it mid">about 4 more sessions</text>
    </>
  );
}

const PIG_PATH = `M${PIG.map((p) => p.join(' ')).join('L')}Z`;
export function BigBuysArt() {
  return (
    <>
      <g transform="translate(150 132) scale(118)">
        <path className="pig" d={PIG_PATH} />
        <circle className="fg" cx="-.62" cy="-.08" r=".035" />
        <path className="pig pig--line" d="M.9.04C1.16.06 1.12-.24 1-.12.94-.02 1.18 0 1.24-.16M0-.4 .28-.36" />
      </g>
      <text x="314" y="42" fontWeight="600">Laptop ₹72,000</text>
      {[0, 1, 2, 3, 4, 5].map((n) => {
        const x = 340 + (n % 3) * 64;
        const y = n < 3 ? 92 : 156;
        return (
          <g key={n} {...slide(40 + n * 26)}>
            <circle className={n < 3 ? 'fg' : 'ln'} cx={x} cy={y} r="26" />
            <text className={n < 3 ? 'mid inv' : 'mid'} x={x} y={y + 7}>₹</text>
          </g>
        );
      })}
      <text x="314" y="222">₹12,000 a month</text>
    </>
  );
}

// month, leaf size, how it looks: filled by what was kept, dry when spending won, still to come
const MONTHS = [
  ['Apr', 0.8, 'full'], ['May', 1, 'full'], ['Jun', 0.7, 'dry'], ['Jul', 1.05, 'full'], ['Aug', 0.9, 'full'], ['Sep', 1, 'full'],
  ['Oct', 0.75, 'dry'], ['Nov', 1.05, 'full'], ['Dec', 0.95, 'full'], ['Jan', 0.8, 'next'], ['Feb', 0.8, 'next'], ['Mar', 0.8, 'next'],
];
export function YearArt() {
  return MONTHS.map(([month, size, look], n) => {
    const x = 46 + (n % 6) * 86;
    const y = n < 6 ? 46 : 178;
    return (
      <g key={month} {...slide((n % 6) * 24 + 20)}>
        <g className={`leaf leaf--${look}`} transform={`translate(${x} ${y}) scale(${size})`}>
          <path className="leaf__shape" d="M0 34C-26 16-22-14 0-36 22-14 26 16 0 34Z" />
          <path className="leaf__vein" d="M0-22V34M0 0-10-9M0 0 10-9M0 15-11 5M0 15 11 5" />
          <path className="leaf__stem" d="M0 34V48" />
        </g>
        <text className="mid" x={x} y={y + 72}>{month}</text>
      </g>
    );
  });
}

const MOODS = [
  ['Rainy', <path key="a" className="ln" d="M-20 2a11 11 0 0 1 3-21 15 15 0 0 1 28-2 12 12 0 0 1 7 23ZM-12 12l-4 11M2 12l-4 11M16 12l-4 11" />],
  ['Sunny', [<circle key="a" className="fg" r="11" />, <path key="b" className="ln" d="M0-18V-26M0 18V26M18 0H26M-18 0H-26M13-13 18-18M-13-13-18-18M13 13 18 18M-13 13-18 18" />]],
  ['Spring', [...[0, 72, 144, 216, 288].map((a) => <ellipse key={a} className="ln" cy="-14" rx="8" ry="11" transform={`rotate(${a})`} />), <circle key="b" className="pop" r="5" />]],
  ['Autumn', <path key="a" className="ln" d="M0 20C-22 8-18-14 0-26 18-14 22 8 0 20ZM0-14V28M0 2-9-6M0 2 9-6" />],
  ['Winter', [0, 60, 120].map((a) => <path key={a} className="ln" transform={`rotate(${a})`} d="M0-25V25M-6-21 0-14 6-21M-6 21 0 14 6 21" />)],
  ['Night owl', <path key="a" className="fg" d="M8-24A24 24 0 1 0 22 12 19 19 0 0 1 8-24Z" />],
  ['Classic', <path key="a" className="fg" d="M0-22C14-24 12-12 20-6 28 2 16 8 14 16 8 26-4 18-12 20-24 20-18 6-22-2-26-14-12-12-10-18-6-24-4-21 0-22Z" />],
];
export function MoodsArt() {
  return MOODS.map(([name, art], n) => (
    <g key={name} {...slide(30 + n * 20)}>
      <g transform={n < 4 ? `translate(${68 + n * 128} 44)` : `translate(${132 + (n - 4) * 128} 172)`}>
        {art}
        <text className="mid" y="54">{name}</text>
      </g>
    </g>
  ));
}
