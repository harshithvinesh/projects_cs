// Year totals: Earned, Spent, Kept (in the mood tint) and the best month.
import { formatINR } from '../../lib/money';
import { bestMonth } from '../../lib/analytics';
import { FULL_MONTHS } from './months';

export default function YearStats({ data }) {
  const { earnedPaise, spentPaise, savedPaise } = data.totals;
  const share = earnedPaise > 0 ? Math.round((savedPaise / earnedPaise) * 100) : null;
  const best = bestMonth(data.months);
  return (
    <div className="an-stats">
      <article className="card an-stat">
        <p className="mono an-stat__k">Earned</p>
        <p className="an-stat__v num">{formatINR(earnedPaise)}</p>
        <p className="mono an-stat__n">after TDS, this FY</p>
      </article>
      <article className="card an-stat">
        <p className="mono an-stat__k">Spent</p>
        <p className="an-stat__v num">{formatINR(spentPaise)}</p>
        <p className="mono an-stat__n">this FY</p>
      </article>
      <article className="card an-stat an-stat--kept">
        <p className="mono an-stat__k">Kept</p>
        <p className="an-stat__v num">{formatINR(savedPaise)}</p>
        <p className="mono an-stat__n">{share === null ? 'nothing came in yet' : `${share}% of what came in`}</p>
      </article>
      <article className="card an-stat">
        <p className="mono an-stat__k">Best month</p>
        <p className="an-stat__v">{best ? FULL_MONTHS[best.index] : '—'}</p>
        <p className="mono an-stat__n">{best ? `kept ${best.pct}%` : 'no months yet'}</p>
      </article>
    </div>
  );
}
