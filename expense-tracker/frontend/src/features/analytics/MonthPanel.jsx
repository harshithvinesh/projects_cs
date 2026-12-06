// The month tapped in the notebook: earned, spent, kept, top category and one line about it.
import { formatINR } from '../../lib/money';
import { keptPct, monthLine } from '../../lib/analytics';
import { hobbyLine } from './hobbyArt';
import { FULL_MONTHS } from './months';

export default function MonthPanel({ month, index, isCurrent, mood }) {
  const autumn = mood === 'AUTUMN';
  const pct = keptPct(month.earnedPaise, month.spentPaise);
  const kept = month.earnedPaise - month.spentPaise;
  return (
    <aside className="an-panel" aria-live="polite">
      <p className="mono an-panel__kicker">{isCurrent ? 'This month, so far' : autumn ? 'Pressed' : 'Done'}</p>
      <p className="an-panel__month">{FULL_MONTHS[index]}</p>
      <dl className="an-panel__list">
        <dt>Earned</dt>
        <dd className="num">{formatINR(month.earnedPaise)}</dd>
        <dt>Spent</dt>
        <dd className="num">{formatINR(month.spentPaise)}</dd>
        <dt>Kept</dt>
        <dd className={kept < 0 ? 'is-negative' : ''}>
          <span className="num">{formatINR(kept)}</span>
          {pct !== null && ` · ${pct}%`}
        </dd>
        <dt>Top category</dt>
        <dd>{month.topCategory?.name ?? '—'}</dd>
      </dl>
      <p className="an-panel__line">{autumn ? monthLine(pct, { isCurrent, nextMonthName: FULL_MONTHS[(index + 1) % 12] }) : hobbyLine(mood, pct, isCurrent)}</p>
    </aside>
  );
}
