import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { useCurrentUser } from '../../app/useAuth';
import { useRoles } from '../../app/useRoles';
import { formatINR } from '../../lib/money';
import { Skeleton } from '../../components/ui/States';
import Odometer from '../../components/ui/Odometer';
import TallyMarks from './TallyMarks';
import DayCalendar from './DayCalendar';

export function Change({ value, invert = false, vs }) {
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

export function StatCard({ icon: Icon, label, paise, delta, to, highlight = false, loading, scene, tone = 'gain' }) {
  return (
    <article className={`card stat-card ${highlight ? 'stat-card--ink' : ''} ${scene ? 'stat-card--scene' : ''}`}>
      {scene}
      <div className="card__header">
        <span className="badge-icon">
          <Icon size={16} aria-hidden="true" />
          {scene && <i className="saved-coin" aria-hidden="true" />}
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
            <Odometer paise={paise} tone={tone} />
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

export default function OverviewTop({ summary }) {
  const { data: user } = useCurrentUser();
  const { clients } = useRoles();
  const s = summary.data;

  return (
    <section className="ov-top" aria-label="Welcome">
      <div className="ov-hello">
        <p className="ov-hello__hi">Welcome back,</p>
        <div className="ov-hello__row">
          <DayCalendar />
          <h1 className="ov-hello__name">
            <Name user={user} />
          </h1>
        </div>
        <div className="ov-hello__meta">
          {s && clients && (
            <>
              <span className="mono">
                {s.clients} client{s.clients === 1 ? '' : 's'} · {s.consultations} session{s.consultations === 1 ? '' : 's'}
              </span>
              <TallyMarks key={s.from} count={s.consultations} />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
