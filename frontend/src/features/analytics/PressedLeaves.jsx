// The pressed-leaf notebook: one leaf per month, April to March, coloured in from the stem up to the share
// of earnings kept (full at 40%); a dry, cracked leaf when spending beat earnings; this month hangs unpressed.
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { MONTH_ORDER, leafFor } from '../../lib/analytics';
import { FULL_MONTHS } from './months';

// Four trees, stem at 0,0, tip up near y = −h.
const SHAPES = {
  maple: {
    d: 'M0,0L-1,-6L-9,-4L-7,-8L-12,-13L-6,-13L-7,-19L-2,-15L0,-23L2,-15L7,-19L6,-13L12,-13L7,-8L9,-4L1,-6Z',
    v: 'M0,-1L0,-19M0,-7L-8,-12M0,-7L8,-12M0,-11L-4,-17M0,-11L4,-17',
    c: 'M-2,-6L-6,-10L-5,-13M2,-12L5,-15',
    h: 23,
  },
  ginkgo: {
    d: 'M0,0L0,-7C-6,-8 -13,-13 -13,-21C-9,-24 -4,-24 -1,-21L0,-17L1,-21C4,-24 9,-24 13,-21C13,-13 6,-8 0,-7Z',
    v: 'M0,-7L-9,-20M0,-7L-5,-22M0,-7L-1,-20M0,-7L5,-22M0,-7L9,-20',
    c: 'M-8,-14L-4,-17L-6,-21M5,-12L9,-17',
    h: 24,
  },
  oak: {
    d: 'M0,0L0,-4C-5,-4 -7,-7 -5,-9C-8,-10 -8,-13 -5,-14C-8,-16 -7,-19 -4,-19C-5,-22 -2,-25 0,-25C2,-25 5,-22 4,-19C7,-19 8,-16 5,-14C8,-13 8,-10 5,-9C7,-7 5,-4 0,-4Z',
    v: 'M0,-2L0,-23M0,-9L-4,-11M0,-9L4,-11M0,-15L-4,-17M0,-15L4,-17',
    c: 'M-3,-10L-1,-14L-4,-18M2,-6L4,-11',
    h: 25,
  },
  birch: {
    d: 'M0,0L0,-3C-6,-5 -9,-12 -8,-17C-7,-21 -3,-25 0,-27C3,-25 7,-21 8,-17C9,-12 6,-5 0,-3Z',
    v: 'M0,-2L0,-25M0,-8L-5,-11M0,-8L5,-11M0,-14L-6,-17M0,-14L6,-17M0,-20L-4,-22M0,-20L4,-22',
    c: 'M-4,-9L-1,-13L-5,-18M3,-15L6,-20',
    h: 27,
  },
};
const TAPE = 'M-9,-2L9,-3.5L10,1.5L9,5L-9,6L-10,2Z';
const SW = 70; // slot width
const SH = 114; // slot height
const X0 = 40;
const Y0 = 46;

function Leaf({ leaf, clip }) {
  const s = SHAPES[leaf.tree];
  return (
    <g className="an-leaf" transform="scale(1.6)">
      <path className="an-leaf__stem" d="M0,0Q1,4 -1,8" />
      {leaf.look === 'dry' ? (
        <>
          <path className="an-leaf__dry" d={s.d} />
          <path className="an-leaf__ink" d={s.d} />
          <path className="an-leaf__crack" d={s.c} />
        </>
      ) : (
        <>
          <clipPath id={clip}>
            <path d={s.d} />
          </clipPath>
          <path className="an-leaf__paper" d={s.d} />
          <rect className="an-leaf__fill" x="-14" y={-s.h * leaf.fill} width="28" height={s.h * leaf.fill + 1} clipPath={`url(#${clip})`} />
          <path className="an-leaf__ink" d={s.d} />
        </>
      )}
      <path className="an-leaf__vein" d={s.v} />
    </g>
  );
}

/** months: the API's 12 rows; currentIndex: this month (0–11), or 12 for a past year. */
export default function PressedLeaves({ months, currentIndex, selected, onSelect, fyText }) {
  const ids = useId();
  const box = useRef(null);
  const [cols, setCols] = useState(6);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const fit = () => setCols(el.clientWidth < 520 ? 4 : 6);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rows = 12 / cols;
  const W = X0 + cols * SW + 14;
  const H = Y0 + rows * SH + 10;
  const holes = [];
  for (let y = 50; y < H; y += 100) holes.push(y);
  const rules = [];
  for (let y = 40; y < H - 6; y += 13) rules.push(y);

  return (
    <div ref={box} className="an-book">
      <svg viewBox={`-6 -6 ${W + 12} ${H + 12}`} role="group" aria-label="Pressed leaves, one per month">
        <g transform={`rotate(-1.2 ${W / 2} ${H / 2})`}>
          <rect className="an-book__paper" width={W} height={H} rx="3" />
          {rules.map((y) => (
            <line key={y} className="an-book__rule" x1="4" x2={W - 4} y1={y} y2={y} />
          ))}
          <line className="an-book__margin" x1="26" x2="26" y1="2" y2={H - 2} />
          {holes.map((y) => (
            <circle key={y} className="an-book__hole" cx="12" cy={y} r="3.4" />
          ))}
          <text className="an-book__head" x="40" y="27">
            {fyText} · KEPT OF WHAT CAME IN
          </text>
          {months.map((m, i) => {
            const leaf = leafFor(m, { index: i, currentIndex });
            const cx = X0 + (i % cols) * SW + SW / 2;
            const top = Y0 + Math.floor(i / cols) * SH;
            const base = top + 72;
            const live = leaf.state !== 'future';
            const pctText = leaf.pct === null ? '—' : `${leaf.pct > 0 ? '+' : ''}${leaf.pct}%`;
            const pick = () => live && onSelect(i);
            return (
              <g
                key={m.month}
                className={`an-month ${i === selected ? 'is-selected' : ''} ${live ? '' : 'is-future'}`}
                role={live ? 'button' : undefined}
                tabIndex={live ? 0 : undefined}
                aria-pressed={live ? i === selected : undefined}
                aria-label={live ? `${FULL_MONTHS[i]}: ${leaf.pct === null ? 'nothing recorded' : `kept ${leaf.pct}%`}` : undefined}
                onClick={pick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    pick();
                  }
                }}
              >
                <rect className="an-month__hit" x={cx - SW / 2 + 4} y={top + 2} width={SW - 8} height={SH - 6} rx="8" />
                {leaf.state === 'pressed' ? (
                  <>
                    <g transform={`translate(${cx} ${base}) rotate(${((i * 37) % 20) - 10})`}>
                      <g className="an-month__shiver">
                        <Leaf leaf={leaf} clip={`${ids}l${i}`} />
                      </g>
                    </g>
                    <path className="an-month__tape" d={TAPE} transform={`translate(${cx} ${base + 2}) rotate(${(i % 3) * 6 - 6})`} />
                  </>
                ) : (
                  <rect className="an-month__slot" x={cx - 24} y={top + 12} width="48" height="70" rx="4" />
                )}
                {leaf.state === 'hanging' && leaf.look && (
                  <g transform={`translate(${cx} ${base - 10})`}>
                    <g className="an-month__swing">
                      <Leaf leaf={leaf} clip={`${ids}l${i}`} />
                    </g>
                  </g>
                )}
                <text className="an-month__label" x={cx} y={base + 24}>
                  {MONTH_ORDER[i]}
                </text>
                {live && (
                  <text className={`an-month__pct ${leaf.look === 'dry' ? 'is-dry' : ''}`} x={cx} y={base + 34}>
                    {leaf.state === 'hanging' ? `${pctText}…` : pctText}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
