import { Link } from 'react-router';
import { ArrowDownLeft, ArrowUpRight, PiggyBank } from 'lucide-react';
import { useCurrentUser } from '../../app/useAuth';
import { formatINR } from '../../lib/money';
import { ErrorState, Skeleton } from '../../components/ui/States';

function Change({ value, invert = false, vs }) {
  if (value === null || value === undefined) return <p className="stat-card__delta">No data to compare yet</p>;
  const good = value === 0 ? null : invert ? value < 0 : value > 0;
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return (
    <p className={`stat-card__delta ${good === false ? 'stat-card__delta--bad' : ''}`}>
      <strong>
        {sign}
        {Math.abs(value)}%
      </strong>{' '}
      {vs}
    </p>
  );
}

function StatCard({ icon: Icon, label, paise, delta, to, highlight = false, loading }) {
  return (
    <article className={`card stat-card ${highlight ? 'stat-card--ink' : ''}`}>
      <div className="card__header">
        <span className="badge-icon">
          <Icon size={16} aria-hidden="true" />
        </span>
        <p className="mono stat-card__label">{label}</p>
      </div>
      {to && (
        <Link to={to} className="icon-btn icon-btn--ink stat-card__go" aria-label={`See ${label.toLowerCase()} transactions`}>
          <ArrowUpRight size={16} />
        </Link>
      )}
      {loading ? (
        <div className="stat-card__body">
          <Skeleton width="70%" height={36} />
          <Skeleton width="55%" height={12} />
        </div>
      ) : (
        <div className="stat-card__body">
          <p className="stat-card__value num" title={formatINR(paise)}>
            {formatINR(paise).replace(/\.00$/, '')}
          </p>
          {delta}
        </div>
      )}
    </article>
  );
}

// "Aarav Mehta" → Aarav <em>Mehta.</em>; one word → <em>Aarav.</em>
function Name({ user }) {
  const full = (user?.name || user?.username || user?.email?.split('@')[0] || '').trim();
  const [first, ...rest] = full.split(/\s+/);
  if (!rest.length) return <em>{first}.</em>;
  return (
    <>
      {first} <em>{rest.join(' ')}.</em>
    </>
  );
}

export default function OverviewTop({ summary, period }) {
  const { data: user } = useCurrentUser();
  const s = summary.data;
  const loading = summary.isPending;
  const savedShare = s && s.earnedPaise > 0 ? Math.round((s.savedPaise / s.earnedPaise) * 100) : null;

  return (
    <section className="ov-top" aria-label="This period">
      <div className="ov-hello">
        <p className="mono">Welcome back,</p>
        <h1 className="ov-hello__name">
          <Name user={user} />
        </h1>
        <div className="ov-hello__meta">
          <span className="chip">Consultant</span>
          {s && (
            <span className="mono">
              {s.clients} client{s.clients === 1 ? '' : 's'} · {s.consultations} session{s.consultations === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </div>

      {summary.isError ? (
        <div className="card ov-top__error">
          <ErrorState compact error={summary.error} onRetry={summary.refetch} />
        </div>
      ) : (
        <>
          <StatCard
            icon={ArrowDownLeft}
            label="Earned"
            paise={s?.earnedPaise}
            loading={loading}
            to="/transactions?type=INCOME"
            delta={s && <Change value={s.change.earned} vs={period.vs} />}
          />
          <StatCard
            icon={ArrowUpRight}
            label="Spent"
            paise={s?.spentPaise}
            loading={loading}
            to="/transactions?type=EXPENSE"
            delta={s && <Change value={s.change.spent} invert vs={period.vs} />}
          />
          <StatCard
            icon={PiggyBank}
            label="Saved"
            paise={s?.savedPaise}
            loading={loading}
            highlight
            delta={
              s && (
                <p className="stat-card__delta">
                  {s.savedPaise < 0 ? (
                    <>
                      Spent <strong className="num">{formatINR(-s.savedPaise)}</strong> more than you earned
                    </>
                  ) : savedShare === null ? (
                    'Nothing earned yet'
                  ) : (
                    <>
                      <strong>{savedShare}%</strong> of what you earned
                    </>
                  )}
                </p>
              )
            }
          />
        </>
      )}
    </section>
  );
}
