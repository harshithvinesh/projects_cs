// Earned vs spent per month (earned solid, spent outlined and hatched) with the % kept line on a right axis.
import { useId, useRef } from 'react';
import Card from '../../components/ui/Card';
import { formatINRCompact } from '../../lib/money';
import { keptPct } from '../../lib/analytics';
import { usePenDraw } from '../../lib/usePenDraw';
import { SHORT_MONTHS } from './months';

const W = 520;
const H = 220;
const L = 40;
const R = 32;
const T = 12;
const B = 22;
const PCT_MIN = -10;
const PCT_MAX = 40;

// A round top for the left axis: 1, 2 or 5 × a power of ten, in paise.
function niceMax(paise) {
  if (paise <= 0) return 100000;
  const p = 10 ** Math.floor(Math.log10(paise));
  return [1, 2, 5, 10].map((k) => k * p).find((v) => v >= paise);
}

export default function YearBars({ months, currentIndex }) {
  const hatch = `${useId()}hatch`;
  const svgRef = useRef(null);
  usePenDraw(svgRef, months.length, { speed: 3 });
  const max = niceMax(Math.max(...months.map((m) => Math.max(m.earnedPaise, m.spentPaise))));
  const iw = (W - L - R) / 12;
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const ky = (p) => T + (H - T - B) * (1 - (Math.min(Math.max(p, PCT_MIN), PCT_MAX) - PCT_MIN) / (PCT_MAX - PCT_MIN));
  const pts = months
    .map((m, i) => ({ i, p: i <= currentIndex ? keptPct(m.earnedPaise, m.spentPaise) : null }))
    .filter((d) => d.p !== null)
    .map(({ i, p }) => ({ x: L + i * iw + iw / 2, y: ky(p), p }));
  // The best month (if it kept anything) gets a loose hand-drawn ring.
  const best = pts.length > 1 ? pts.reduce((a, b) => (b.p > a.p ? b : a)) : null;

  return (
    <Card title={<>Earned vs <em>spent</em></>} className="an-chart">
      <p className="mono an-hint">By month · line = % kept</p>
      <svg ref={svgRef} className="an-bars" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Earned and spent each month, with the share kept">
        <defs>
          <pattern id={hatch} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line className="an-bars__hatch" x1="0" y1="0" x2="0" y2="4" />
          </pattern>
        </defs>
        {[0, 0.5, 1].map((k) => (
          <g key={k}>
            <line data-pen="stroke" className="an-bars__grid" x1={L} x2={W - R} y1={y(max * k)} y2={y(max * k)} />
            <text data-pen="fade" className="an-bars__axis num" x={L - 6} y={y(max * k) + 3} textAnchor="end">
              {k ? formatINRCompact(max * k) : '0'}
            </text>
          </g>
        ))}
        {[0, 20, 40].map((p) => (
          <text key={p} data-pen="fade" className="an-bars__axis" x={W - R + 6} y={ky(p) + 3}>
            {p}%
          </text>
        ))}
        {months.map((m, i) => {
          const x = L + i * iw + iw * 0.14;
          const bw = iw * 0.34;
          return (
            <g key={m.month}>
              {i <= currentIndex ? (
                <>
                  <rect data-pen="fill" className="an-bars__earned" x={x} y={y(m.earnedPaise)} width={bw} height={y(0) - y(m.earnedPaise)} rx="2" />
                  <rect data-pen="fill" x={x + bw + 1.5} y={y(m.spentPaise)} width={bw} height={y(0) - y(m.spentPaise)} rx="2" fill={`url(#${hatch})`} />
                  <rect data-pen="stroke" className="an-bars__spent" x={x + bw + 1.5} y={y(m.spentPaise)} width={bw} height={y(0) - y(m.spentPaise)} rx="2" />
                </>
              ) : (
                <rect data-pen="fade" className="an-bars__future" x={x} y={y(max * 0.2)} width={bw * 2 + 1.5} height={y(0) - y(max * 0.2)} rx="2" />
              )}
              <text data-pen="fade" className="an-bars__axis" x={L + i * iw + iw / 2} y={H - 6} textAnchor="middle">
                {SHORT_MONTHS[i]}
              </text>
              {i <= currentIndex && m.spentPaise > m.earnedPaise && (
                <path data-pen="stroke" className="an-bars__flag" d={`M${L + i * iw + iw / 2 - 11},${H + 1} q5.5,-2.5 11,0 t11,0`} />
              )}
            </g>
          );
        })}
        {pts.length > 1 && <path data-pen="stroke" data-pen-slow="1" className="an-bars__line" d={pts.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join('')} />}
        {pts.map((p) => (
          <circle key={p.x} data-pen="fade" className={`an-bars__dot ${p.p < 0 ? 'is-dry' : ''}`} cx={p.x} cy={p.y} r="3.2" />
        ))}
        {best && best.p > 0 && (
          <path
            data-pen="stroke"
            className="an-bars__ring"
            d={`M${best.x + 11},${best.y - 3} C${best.x + 12},${best.y - 13} ${best.x - 13},${best.y - 13} ${best.x - 12},${best.y} C${best.x - 11},${best.y + 11} ${best.x + 13},${best.y + 10} ${best.x + 12},${best.y - 1} C${best.x + 11},${best.y - 7} ${best.x + 6},${best.y - 10} ${best.x + 1},${best.y - 11}`}
          />
        )}
      </svg>
      <p className="mono an-key">
        <span><i className="an-key__earned" />Earned</span>
        <span><i className="an-key__spent" />Spent</span>
        <span><i className="an-key__line" />% kept</span>
      </p>
    </Card>
  );
}
