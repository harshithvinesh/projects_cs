// The Analytics hero on every mood but Autumn: one piece of that season's hobby per month, April to March
// (paper boats, seashells, a seed tray, a knitted scarf, a star chart, a stamp album). Same layout and
// month states as PressedLeaves; the drawings live in hobbyArt.js.
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { MONTH_ORDER, leafFor } from '../../lib/analytics';
import { HOBBIES, hobbyBackdrop, hobbyPiece } from './hobbyArt';
import { FULL_MONTHS } from './months';

const SW = 70;
const SH = 114;
const X0 = 40;
const Y0 = 46;

export default function HobbyBook({ mood, months, currentIndex, selected, onSelect, fyText }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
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

  const hobby = HOBBIES[mood];
  const rows = 12 / cols;
  const W = X0 + cols * SW + 14;
  const H = Y0 + rows * SH + 10;
  const slot = (i) => [X0 + (i % cols) * SW + SW / 2, Y0 + Math.floor(i / cols) * SH + 72];
  const bases = Array.from({ length: rows }, (_, r) => Y0 + r * SH + 72);
  const backdrop = hobbyBackdrop(mood, {
    W,
    H,
    bases,
    slots: months.map((_, i) => slot(i)),
    currentIndex,
    scale: hobby.scale,
  });

  return (
    <div ref={box} className={`an-book hb-book hb-book--${mood.toLowerCase()}`}>
      <svg viewBox={`-6 -6 ${W + 12} ${H + 12}`} role="group" aria-label={`${hobby.title.join(' ')}, one per month`}>
        <rect className="an-book__paper" width={W} height={H} rx="3" />
        <g dangerouslySetInnerHTML={{ __html: backdrop }} />
        <text className="an-book__head" x="40" y="27">
          {fyText} · {hobby.head}
        </text>
        {months.map((m, i) => {
          const leaf = leafFor(m, { index: i, currentIndex });
          const [cx, base] = slot(i);
          const top = base - 72;
          const live = leaf.state !== 'future';
          const isCurrent = leaf.state === 'hanging';
          const bad = leaf.pct !== null && leaf.pct < 0;
          const pctText = leaf.pct === null ? '—' : `${leaf.pct > 0 ? '+' : ''}${leaf.pct}%`;
          const pick = () => live && onSelect(i);
          const drawn = live && leaf.pct !== null;
          const piece = drawn ? hobbyPiece(mood, { i, pct: leaf.pct, isCurrent, id }) : '';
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
              {drawn ? (
                <g transform={`translate(${cx} ${base})`}>
                  <g className={isCurrent ? hobby.move : 'an-month__shiver'}>
                    <g transform={`scale(${hobby.scale})`} dangerouslySetInnerHTML={{ __html: piece }} />
                  </g>
                </g>
              ) : mood === 'WINTER' ? (
                <rect className="an-month__slot" x={cx - 35} y={base - 50} width="70" height="32" />
              ) : (
                <rect className="an-month__slot" x={cx - 24} y={top + 12} width="48" height="70" rx="4" />
              )}
              <text className="an-month__label" x={cx} y={base + 24}>
                {MONTH_ORDER[i]}
              </text>
              {live && (
                <text className={`an-month__pct ${bad ? 'is-dry' : ''}`} x={cx} y={base + 34}>
                  {isCurrent ? `${pctText}…` : pctText}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
