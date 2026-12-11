import { useMemo, useRef, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import Card from '../../components/ui/Card';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR, formatINRCompact } from '../../lib/money';
import { fyLabel, fyStartYear, monthKeyLabel, shortMonth } from '../../lib/dates';
import { usePenDraw } from '../../lib/usePenDraw';
import { useTrend } from './useDashboard';

// Monthly: the last 6 months. FY: the last 24 months folded into April–March years (PRD F14).
function toBuckets(trend, mode) {
  if (mode === 'monthly') {
    return trend.slice(-6).map((t) => ({ key: t.month, short: shortMonth(t.month), long: monthKeyLabel(t.month), earned: t.earnedPaise, spent: t.spentPaise }));
  }
  const byFy = new Map();
  for (const t of trend) {
    const [y, m] = t.month.split('-').map(Number);
    const fy = fyStartYear(y, m);
    const b = byFy.get(fy) || { key: String(fy), short: fyLabel(fy, true), long: fyLabel(fy), earned: 0, spent: 0 };
    b.earned += t.earnedPaise;
    b.spent += t.spentPaise;
    byFy.set(fy, b);
  }
  return [...byFy.values()];
}

// Round the axis up to 1 / 2 / 5 × 10^n and split it into clean steps (₹25K, ₹50K… not ₹33.3K).
function niceAxis(value) {
  if (value <= 0) return { max: 100000, ticks: [0, 50000, 100000] }; // ₹1,000
  const exp = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => s * exp >= value);
  const max = step * exp;
  const parts = step === 5 ? 5 : 4;
  return { max, ticks: Array.from({ length: parts + 1 }, (_, i) => (max * i) / parts) };
}

function spentLabel(b) {
  if (b.earned <= 0) return b.spent > 0 ? 'NO INCOME' : 'NOTHING YET';
  const ratio = b.spent / b.earned;
  return ratio > 1 ? `SPENT ${ratio.toFixed(1)}× EARNED` : `SPENT ${Math.round(ratio * 100)}%`;
}

function Bars({ buckets, selected, onSelect, drawKey }) {
  const svgRef = useRef(null);
  usePenDraw(svgRef, drawKey, { speed: 2.2 });
  const W = 340, H = 222, L = 44, R = 334, T = 46, B = 190;
  const n = buckets.length;
  const { max, ticks } = niceAxis(Math.max(...buckets.map((b) => Math.max(b.earned, b.spent))) * 1.08);
  const slot = (R - L) / n;
  const bw = Math.min(30, slot * 0.56);
  const x = (i) => L + slot * (i + 0.5);
  const y = (v) => B - (v / max) * (B - T);

  const sel = buckets[selected];
  const prev = buckets[selected - 1];
  const change = prev && prev.earned > 0 ? ((sel.earned - prev.earned) / prev.earned) * 100 : null;
  const share = spentLabel(sel);
  const top = y(Math.max(sel.earned, sel.spent));
  const tw = 132;
  const left = selected >= n / 2;
  const tx = left ? x(selected) - bw / 2 - 8 - tw : x(selected) + bw / 2 + 8;
  const ty = Math.min(Math.max(top, T), B - 58);

  const onKey = (i) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(i);
    }
    if (e.key === 'ArrowRight' && i < n - 1) e.currentTarget.nextElementSibling?.focus();
    if (e.key === 'ArrowLeft' && i > 0) e.currentTarget.previousElementSibling?.focus();
  };

  return (
    <svg ref={svgRef} className="bars" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Earned and spent. Choose a bar for details.">
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" className="bars__hatch" />
        </pattern>
        <pattern id="hatch-ink" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" className="bars__hatch bars__hatch--ink" />
        </pattern>
      </defs>
      <g className="bars__grid">
        {ticks.map((v) => (
          <g key={v}>
            <line data-pen="stroke" x1={L} x2={R} y1={y(v)} y2={y(v)} />
            <text data-pen="fade" className="num" x={L - 8} y={y(v) + 3} textAnchor="end">
              {v ? formatINRCompact(v) : '0'}
            </text>
          </g>
        ))}
      </g>
      <g>
        {buckets.map((b, i) => {
          const on = i === selected;
          const ye = y(b.earned);
          const ys = y(b.spent);
          return (
            <g
              key={b.key}
              className="bars__bar"
              tabIndex={0}
              role="button"
              aria-pressed={on}
              aria-label={`${b.long}: earned ${formatINR(b.earned)}, spent ${formatINR(b.spent)}`}
              onClick={() => onSelect(i)}
              onKeyDown={onKey(i)}
            >
              <rect className="bars__hit" x={x(i) - slot / 2} y={T - 30} width={slot} height={B - T + 30} />
              {b.earned > 0 && (
                <rect data-pen="fill" className={`bars__track ${on ? 'is-on' : ''}`} x={x(i) - bw / 2} y={ye} width={bw} height={B - ye} rx={bw / 2} fill={`url(#${on ? 'hatch-ink' : 'hatch'})`} />
              )}
              {b.spent > 0 && <rect data-pen="fill" className={`bars__fill ${on ? 'is-on' : ''}`} x={x(i) - bw / 2} y={ys} width={bw} height={B - ys} rx={bw / 2} />}
              {/* Earned outline on top, so it stays visible when spending is higher */}
              {b.earned > 0 && b.spent > b.earned && (
                <rect data-pen="stroke" className={`bars__outline ${on ? 'is-on' : ''}`} x={x(i) - bw / 2} y={ye} width={bw} height={B - ye} rx={bw / 2} />
              )}
              <circle data-pen="fade" className={`bars__dot ${on ? 'is-on' : ''}`} cx={x(i)} cy={Math.min(ye, ys) - 10} r={on ? 5 : 3.5} />
              <text data-pen="fade" className={on ? 'is-on' : ''} x={x(i)} y={B + 18} textAnchor="middle">
                {b.short.toUpperCase()}
              </text>
              {/* spent more than earned: flagged with a red wavy line, as a hand would */}
              {b.spent > b.earned && b.spent > 0 && (
                <path data-pen="stroke" className="bars__flag" d={`M${x(i) - 13},${B + 25} q6.5,-3 13,0 t13,0`} />
              )}
            </g>
          );
        })}
      </g>
      {change !== null && (
        <g aria-hidden="true" data-pen="fade">
          <rect className="bars__pill" x={x(selected) - 23} y={top - 38} width="46" height="16" rx="8" />
          <text className="bars__pill-text" x={x(selected)} y={top - 27} textAnchor="middle">
            {change >= 0 ? '+' : '−'}
            {Math.abs(change).toFixed(1)}%
          </text>
        </g>
      )}
      <g aria-hidden="true" className="bars__tip" data-pen="fade">
        <rect x={tx} y={ty} width={tw} height="56" rx="10" />
        <text x={tx + 10} y={ty + 15}>
          {sel.long.toUpperCase()}
        </text>
        <text className="bars__tip-big num" x={tx + 10} y={ty + 34}>
          {formatINRCompact(sel.earned)}
        </text>
        <text x={tx + 10} y={ty + 48}>
          {share}
        </text>
      </g>
    </svg>
  );
}

export default function EarnedSpentCard() {
  const [mode, setMode] = useState('monthly');
  const [picked, setPicked] = useState({}); // mode → index; default is the latest bucket
  const trend = useTrend(mode === 'monthly' ? 6 : 24);
  const buckets = useMemo(() => (trend.data ? toBuckets(trend.data, mode) : []), [trend.data, mode]);
  const selected = Math.min(picked[mode] ?? buckets.length - 1, buckets.length - 1);
  const empty = buckets.every((b) => b.earned === 0 && b.spent === 0);

  return (
    <Card
      className="ov-bars"
      title={
        <>
          Earned vs <em>spent</em>
        </>
      }
      icon={BarChart3}
      action={
        <div className="seg" role="group" aria-label="Period">
          {[
            ['monthly', 'MONTHLY'],
            ['fy', 'FY'],
          ].map(([value, label]) => (
            <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>
              {label}
            </button>
          ))}
        </div>
      }
    >
      {trend.isPending ? (
        <Skeleton height={200} radius={14} />
      ) : trend.isError ? (
        <ErrorState error={trend.error} onRetry={trend.refetch} />
      ) : empty ? (
        <EmptyState icon={BarChart3} title="Nothing to compare yet">
          Log a session or an expense and each month appears here.
        </EmptyState>
      ) : (
        <>
          <Bars buckets={buckets} drawKey={mode} selected={selected} onSelect={(i) => setPicked((p) => ({ ...p, [mode]: i }))} />
          <p className="mono legend">
            <span>
              <i className="legend__solid" />
              Spent
            </span>
            <span>
              <i className="legend__hatch" />
              Earned
            </span>
          </p>
        </>
      )}
    </Card>
  );
}
