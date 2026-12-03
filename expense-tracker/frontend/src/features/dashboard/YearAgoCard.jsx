import { History } from 'lucide-react';
import { ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR } from '../../lib/money';
import { periodBounds, yearEarlier } from '../../lib/dates';
import { Change } from './OverviewTop';
import { useSummary } from './useDashboard';

const pct = (now, before) => (before ? Math.round(((now - before) / Math.abs(before)) * 1000) / 10 : null);
const short = (paise) => formatINR(paise).replace(/\.00$/, '');

// What you spent this period against the same period a year earlier (for an FY, the previous FY).
export default function YearAgoCard({ period, summary }) {
  const before = useSummary(yearEarlier(periodBounds(period)));
  const now = summary.data;
  const then = before.data;
  const loading = summary.isPending || before.isPending;
  const failed = summary.isError ? summary : before.isError ? before : null;

  return (
    <article className="card stat-card ov-yoy" aria-label="Spent compared with a year earlier">
      <div className="card__header">
        <span className="badge-icon">
          <History size={16} aria-hidden="true" />
        </span>
        <p className="mono stat-card__label">vs a year ago</p>
      </div>
      {failed ? (
        <ErrorState compact error={failed.error} onRetry={failed.refetch} />
      ) : loading ? (
        <div className="stat-card__body">
          <Skeleton width="70%" height={36} />
          <Skeleton width="55%" height={12} />
        </div>
      ) : (
        <div className="stat-card__body">
          <p className="stat-card__value num" title={`Spent ${formatINR(now.spentPaise)}`}>
            {short(now.spentPaise)}
          </p>
          <Change value={pct(now.spentPaise, then.spentPaise)} invert vs={`vs ${short(then.spentPaise)} spent a year ago`} />
          <p className="stat-card__delta">
            Earned <strong className="num">{short(now.earnedPaise)}</strong> vs {short(then.earnedPaise)}
          </p>
        </div>
      )}
    </article>
  );
}
