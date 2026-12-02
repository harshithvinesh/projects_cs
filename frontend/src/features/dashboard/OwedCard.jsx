import { useState } from 'react';
import { Link } from 'react-router';
import { Check, HandCoins } from 'lucide-react';
import Card from '../../components/ui/Card';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR } from '../../lib/money';
import { daysAgo, formatDay } from '../../lib/dates';
import { useOwed, useSetConsultationStatus } from './useDashboard';

const VISIBLE = 5;

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function reminderText(c) {
  return `Hi ${c.client.name.split(' ')[0]}, a gentle reminder about ${formatINR(c.feePaise)} for our session on ${formatDay(c.date)}. Thank you!`;
}

function OwedRow({ c, onPaid, saving }) {
  const [copied, setCopied] = useState(false);
  const late = daysAgo(c.date);

  async function remind() {
    try {
      await navigator.clipboard.writeText(reminderText(c));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this reminder:', reminderText(c)); // clipboard blocked: let them copy by hand
    }
  }

  return (
    <li className="owed__row">
      <span className="avatar avatar--initials owed__avatar" aria-hidden="true">
        {initials(c.client.name)}
      </span>
      <div className="owed__who">
        <p className="owed__name">{c.client.name}</p>
        <p className="mono">
          {late === 0 ? 'Today' : <b>{late} day{late === 1 ? '' : 's'} late</b>} · {formatDay(c.date)}
        </p>
      </div>
      <p className="owed__amount num">{formatINR(c.feePaise)}</p>
      <div className="owed__actions">
        <button type="button" className="mini-btn" onClick={remind} aria-label={`Copy a payment reminder for ${c.client.name}`}>
          {copied ? 'COPIED ✓' : 'REMIND'}
        </button>
        <button
          type="button"
          className="mini-btn mini-btn--ink"
          onClick={onPaid}
          disabled={saving}
          aria-label={`Mark ${c.client.name}'s session on ${formatDay(c.date)} paid`}
        >
          <Check size={12} aria-hidden="true" /> PAID
        </button>
      </div>
    </li>
  );
}

// PRD F18, "You're owed" half. Bills you pay need the Bill model (next backend step).
export default function OwedCard({ onLogSession }) {
  const owed = useOwed();
  const setStatus = useSetConsultationStatus();
  const rows = owed.data || [];
  const total = rows.reduce((sum, c) => sum + c.feePaise, 0);

  return (
    <Card
      className="ov-owed"
      title={
        <>
          Owed <em>to you</em>
        </>
      }
      icon={HandCoins}
    >
      {owed.isPending ? (
        <div className="owed__loading">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={44} radius={12} />
          ))}
        </div>
      ) : owed.isError ? (
        <ErrorState error={owed.error} onRetry={owed.refetch} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Check} title="Nobody owes you anything" action={<button type="button" className="mini-btn" onClick={onLogSession}>LOG A SESSION</button>}>
          Unpaid sessions show up here with a ready-to-send reminder.
        </EmptyState>
      ) : (
        <>
          <ul className="owed">
            {rows.slice(0, VISIBLE).map((c) => (
              <OwedRow
                key={c.id}
                c={c}
                saving={setStatus.isPending && setStatus.variables?.id === c.id}
                onPaid={() => setStatus.mutate({ id: c.id, status: 'PAID' })}
              />
            ))}
          </ul>
          {rows.length > VISIBLE && (
            <Link to="/clients" className="mono owed__more">
              +{rows.length - VISIBLE} more on Clients
            </Link>
          )}
          <p className="mono owed__total">
            <span>To collect</span>
            <b className="num">{formatINR(total)}</b>
          </p>
        </>
      )}
    </Card>
  );
}
