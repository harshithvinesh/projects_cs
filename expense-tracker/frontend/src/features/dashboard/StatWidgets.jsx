import { ArrowDownLeft, ArrowUpRight, PiggyBank } from 'lucide-react';
import { ErrorState } from '../../components/ui/States';
import { formatINR } from '../../lib/money';
import { useMood } from '../../app/useMood';
import { SavedScene } from '../mood/TintMoments';
import { Change, StatCard } from './OverviewTop';

// The Earned · Spent · Saved cards as board widgets (they share the period summary).
function StatError({ summary }) {
  return (
    <article className="card stat-card">
      <ErrorState compact error={summary.error} onRetry={summary.refetch} />
    </article>
  );
}

export function EarnedStat({ summary, range }) {
  if (summary.isError) return <StatError summary={summary} />;
  return (
    <StatCard
      icon={ArrowDownLeft}
      label="Earned"
      paise={summary.data?.earnedPaise}
      loading={summary.isPending}
      to="/transactions?type=INCOME"
      delta={summary.data && <Change value={summary.data.change.earned} vs={range.vs} />}
    />
  );
}

export function SpentStat({ summary, range }) {
  if (summary.isError) return <StatError summary={summary} />;
  return (
    <StatCard
      icon={ArrowUpRight}
      label="Spent"
      tone="cost"
      paise={summary.data?.spentPaise}
      loading={summary.isPending}
      to="/transactions?type=EXPENSE"
      delta={summary.data && <Change value={summary.data.change.spent} invert vs={range.vs} />}
    />
  );
}

function SavedDelta({ s }) {
  const share = s.earnedPaise > 0 ? Math.round((s.savedPaise / s.earnedPaise) * 100) : null;
  return (
    <p className="stat-card__delta">
      {s.savedPaise < 0 ? (
        <>
          Spent <strong className="num">{formatINR(-s.savedPaise)}</strong> more than you earned
        </>
      ) : share === null ? (
        'Nothing earned yet'
      ) : (
        <>
          <strong>{share}%</strong> of what you earned
        </>
      )}
    </p>
  );
}

export function SavedStat({ summary }) {
  const { effects } = useMood();
  if (summary.isError) return <StatError summary={summary} />;
  return (
    <StatCard
      icon={PiggyBank}
      label="Saved"
      paise={summary.data?.savedPaise}
      loading={summary.isPending}
      highlight
      scene={effects ? <SavedScene /> : null}
      delta={summary.data && <SavedDelta s={summary.data} />}
    />
  );
}
