import { ArrowDownRight, ArrowUpRight, BriefcaseBusiness, Minus, Plus } from 'lucide-react';
import { useCurrentUser } from '../../app/useAuth';
import { formatINRCompact, formatINR } from '../../lib/money';
import { formatMonthYear, greeting } from '../../lib/dates';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import { ErrorState, Skeleton } from '../../components/ui/States';
import { useSummary } from './useDashboard';

// change: % vs last period (or null). For spending, going up is bad.
function Change({ value, invert = false }) {
  if (value === null || value === undefined) {
    return <span className="change change--flat">No data last month</span>;
  }
  const up = value > 0;
  const good = value === 0 ? null : invert ? !up : up;
  const Icon = value === 0 ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`change ${good === null ? 'change--flat' : good ? 'change--good' : 'change--bad'}`}>
      <Icon size={14} aria-hidden="true" />
      {up ? '+' : value < 0 ? '−' : ''}
      {Math.abs(value)}% <span className="visually-hidden">vs last month</span>
    </span>
  );
}

function Stat({ label, value, title, change }) {
  return (
    <div className="stat">
      <p className="stat__value num" title={title}>
        {value}
      </p>
      <p className="stat__label">{label}</p>
      {change}
    </div>
  );
}

export default function HeroCard({ onAdd }) {
  const { data: user } = useCurrentUser();
  const summary = useSummary();
  const firstName = (user?.name || user?.username || '').split(' ')[0];
  const s = summary.data;

  return (
    <section className="card hero" aria-labelledby="hero-title">
      <div className="hero__top">
        <div className="hero__intro">
          <p className="eyebrow">This month · {formatMonthYear()}</p>
          <h2 id="hero-title" className="hero__title">
            {greeting()}
            {firstName && (
              <>
                ,<br />
                {firstName}
              </>
            )}
          </h2>
          <p className="hero__text">
            {s
              ? s.consultations
                ? `${s.consultations} session${s.consultations === 1 ? '' : 's'} with ${s.clients} client${s.clients === 1 ? '' : 's'} so far.`
                : 'No sessions logged yet this month.'
              : ' '}
          </p>
          <div className="hero__actions">
            <Button icon={BriefcaseBusiness} onClick={() => onAdd('CONSULTATION')}>
              Log a session
            </Button>
            <Button variant="secondary" icon={Plus} onClick={() => onAdd('EXPENSE')}>
              Add expense
            </Button>
          </div>
        </div>
        <Avatar user={user} size={168} className="hero__avatar" />
      </div>

      <div className="hero__stats" aria-live="polite">
        {summary.isPending ? (
          Array.from({ length: 4 }, (_, i) => (
            <div className="stat" key={i}>
              <Skeleton width="70%" height={36} />
              <Skeleton width="50%" height={12} />
            </div>
          ))
        ) : summary.isError ? (
          <ErrorState compact error={summary.error} onRetry={summary.refetch} />
        ) : (
          <>
            <Stat label="Clients" value={s.clients} change={<Change value={s.change.clients} />} />
            <Stat
              label="Earned"
              value={formatINRCompact(s.earnedPaise)}
              title={formatINR(s.earnedPaise)}
              change={<Change value={s.change.earned} />}
            />
            <Stat
              label="Spent"
              value={formatINRCompact(s.spentPaise)}
              title={formatINR(s.spentPaise)}
              change={<Change value={s.change.spent} invert />}
            />
            <Stat
              label="Saved"
              value={formatINRCompact(s.savedPaise)}
              title={formatINR(s.savedPaise)}
              change={<Change value={s.change.saved} />}
            />
          </>
        )}
      </div>
    </section>
  );
}
