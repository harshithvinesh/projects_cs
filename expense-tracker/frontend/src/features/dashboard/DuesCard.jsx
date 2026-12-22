import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { CalendarClock, Check, Plus } from 'lucide-react';
import { useRoles } from '../../app/useRoles';
import Card from '../../components/ui/Card';
import { ErrorState, Skeleton } from '../../components/ui/States';
import { errorMessage } from '../../api/client';
import { formatINR } from '../../lib/money';
import { daysAgo, daysUntil, dueLabel, formatDay } from '../../lib/dates';
import { billUnpaid } from '../../lib/storm';
import { useOwed, useSetConsultationStatus } from './useDashboard';
import { useBills, useToggleBillPaid } from './useDues';
import AddBillModal from './AddBillModal';
import PaidStamp from '../../components/ui/PaidStamp';
import PencilInk, { INK_MS } from '../../components/ui/PencilInk';
import { useStampMotion } from '../../components/ui/useStampMotion';

// PRD F18 "Due & owed": bills you pay (with a paid switch) and sessions clients still owe you.
const SHOW_BILLS = 4;
const SHOW_PAID = 2;
const SHOW_OWED = 4;
const REPEATS = { NONE: '', MONTHLY: ' · monthly', YEARLY: ' · yearly' };
const SOON_DAYS = 30; // bills due further out stay off the overview

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

// ---------- you pay ----------
function BillRow({ bill, onToggle, saving }) {
  const paid = bill.settled || bill.paidRecently;
  const [justPaid, setJustPaid] = useState(false); // stamp it straight away, before the server answers
  const late = !paid && daysUntil(bill.dueDate) < 0;
  const meta = paid
    ? bill.repeat !== 'NONE' && !bill.stoppedAt
      ? `Paid ${formatDay(bill.lastPaidAt)} · next ${formatDay(bill.dueDate)}`
      : `Paid ${formatDay(bill.lastPaidAt)}`
    : `${dueLabel(bill.dueDate)} · ${formatDay(bill.dueDate)}${REPEATS[bill.repeat]}`;
  return (
    <li className={`owed__row bill ${paid ? 'is-paid' : ''}`}>
      <span className="avatar avatar--initials owed__avatar" aria-hidden="true">
        {initials(bill.title)}
      </span>
      <div className="owed__who">
        <p className="owed__name bill__title">{bill.title}</p>
        <p className="mono">{late ? <b>{meta}</b> : meta}</p>
      </div>
      <p className="owed__amount num bill__amount">{formatINR(bill.amountPaise)}</p>
      {(paid || justPaid) && <PaidStamp id={bill.id} date={paid ? bill.lastPaidAt : undefined} animate={justPaid} />}
      <button
        type="button"
        role="switch"
        aria-checked={paid}
        className="switch"
        disabled={saving}
        onClick={() => {
          setJustPaid(!paid);
          onToggle(!paid, () => setJustPaid(false));
        }}
        aria-label={paid ? `Undo the payment for ${bill.title}` : `Mark ${bill.title} paid`}
      />
    </li>
  );
}

function YouPay({ onAdd }) {
  const bills = useBills();
  const toggle = useToggleBillPaid();
  if (bills.isPending) return <Skeleton height={96} radius={12} />;
  if (bills.isError) return <ErrorState compact error={bills.error} onRetry={bills.refetch} />;

  // Unpaid bills due soon (soonest first), then anything paid in the last week, so a
  // payment you just switched on stays visible and can be undone.
  const all = bills.data || [];
  const unpaid = all.filter((b) => billUnpaid(b) && daysUntil(b.dueDate) <= SOON_DAYS).slice(0, SHOW_BILLS);
  const visible = [...unpaid, ...all.filter((b) => b.paidRecently).slice(0, SHOW_PAID)];

  return (
    <>
      {visible.length === 0 ? (
        <p className="dues__empty">
          Nothing due in the next {SOON_DAYS} days.{' '}
          <button type="button" className="link-btn" onClick={onAdd}>
            Add a bill
          </button>
        </p>
      ) : (
        <ul className="owed">
          {visible.map((b) => (
            <BillRow
              key={b.id}
              bill={b}
              saving={toggle.isPending && toggle.variables?.id === b.id}
              onToggle={(paid, onError) => toggle.mutate({ id: b.id, paid }, { onError })}
            />
          ))}
        </ul>
      )}
      {toggle.isError && (
        <p className="field__error" role="alert">
          {errorMessage(toggle.error, 'Could not update that bill.')}
        </p>
      )}
    </>
  );
}

// ---------- you're owed ----------
// Clients pay the fee minus the TDS they deduct (PRD F13), so that is what is owed.
function reminderText(c) {
  return `Hi ${c.client.name.split(' ')[0]}, a gentle reminder about ${formatINR(c.feePaise - c.tdsPaise)} for our session on ${formatDay(c.date)}. Thank you!`;
}

const STAMP_WAIT_MS = 850; // let the stamp land before the paid session leaves the list

function OwedRow({ c, onPaid, saving }) {
  const [copied, setCopied] = useState(false);
  const [inked, setInked] = useState(false);
  const [stamping, setStamping] = useState(false);
  const motion = useStampMotion();
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The pen inks the pencilled name first, then the stamp comes down, then the row leaves.
  function markPaid() {
    setInked(true);
    const undo = () => {
      setInked(false);
      setStamping(false);
    };
    if (!motion) {
      setStamping(true);
      onPaid(undo);
      return;
    }
    timer.current = setTimeout(() => {
      setStamping(true);
      timer.current = setTimeout(() => onPaid(undo), STAMP_WAIT_MS);
    }, INK_MS);
  }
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
        <p className="owed__name">
          <PencilInk text={c.client.name} inked={inked} />
        </p>
        <p className="mono">
          {late === 0 ? 'Today' : <b>{late} day{late === 1 ? '' : 's'} late</b>} · {formatDay(c.date)}
        </p>
      </div>
      <p className="owed__amount num">{formatINR(c.feePaise - c.tdsPaise)}</p>
      {stamping && <PaidStamp id={c.id} animate />}
      <div className="owed__actions">
        <button type="button" className="mini-btn" onClick={remind} aria-label={`Copy a payment reminder for ${c.client.name}`}>
          {copied ? 'COPIED ✓' : 'REMIND'}
        </button>
        <button
          type="button"
          className="mini-btn mini-btn--ink"
          onClick={markPaid}
          disabled={saving || inked}
          aria-label={`Mark ${c.client.name}'s session on ${formatDay(c.date)} paid`}
        >
          <Check size={12} aria-hidden="true" /> PAID
        </button>
      </div>
    </li>
  );
}

function YoureOwed({ onLogSession }) {
  const owed = useOwed();
  const setStatus = useSetConsultationStatus();
  if (owed.isPending) return <Skeleton height={96} radius={12} />;
  if (owed.isError) return <ErrorState compact error={owed.error} onRetry={owed.refetch} />;
  const rows = owed.data || [];
  if (rows.length === 0) {
    return (
      <p className="dues__empty">
        Nobody owes you anything.{' '}
        <button type="button" className="link-btn" onClick={onLogSession}>
          Log a session
        </button>
      </p>
    );
  }
  return (
    <>
      <ul className="owed">
        {rows.slice(0, SHOW_OWED).map((c) => (
          <OwedRow
            key={c.id}
            c={c}
            saving={setStatus.isPending && setStatus.variables?.id === c.id}
            onPaid={(onError) => setStatus.mutate({ id: c.id, status: 'PAID' }, { onError })}
          />
        ))}
      </ul>
      {rows.length > SHOW_OWED && (
        <Link to="/clients" className="mono owed__more">
          +{rows.length - SHOW_OWED} more on Clients
        </Link>
      )}
    </>
  );
}

// Totals for the footer, from the same cached queries.
function Totals({ clients }) {
  const bills = useBills();
  const owed = useOwed();
  const toPay = (bills.data || [])
    .filter((b) => billUnpaid(b) && daysUntil(b.dueDate) <= SOON_DAYS)
    .reduce((s, b) => s + b.amountPaise, 0);
  const toCollect = (owed.data || []).reduce((s, c) => s + c.feePaise - c.tdsPaise, 0);
  return (
    <div className="mono owed__total">
      <span>
        Still to pay <b className="num">{formatINR(toPay)}</b>
      </span>
      {clients && (
        <span>
          To collect <b className="num">{formatINR(toCollect)}</b>
        </span>
      )}
    </div>
  );
}

export default function DuesCard({ onLogSession }) {
  const [adding, setAdding] = useState(false);
  const { clients } = useRoles(); // without Clients it's just the bills
  return (
    <Card
      className="ov-dues"
      title={
        clients ? (
          <>
            Due &amp; <em>owed</em>
          </>
        ) : (
          <>
            Bills <em>due</em>
          </>
        )
      }
      icon={CalendarClock}
      action={
        <button type="button" className="icon-btn icon-btn--sm" onClick={() => setAdding(true)} aria-label="Add a bill" title="Add a bill">
          <Plus size={16} />
        </button>
      }
    >
      <p className="mono">You pay</p>
      <YouPay onAdd={() => setAdding(true)} />
      {clients && (
        <>
          <p className="mono dues__label">You&apos;re owed</p>
          <YoureOwed onLogSession={onLogSession} />
        </>
      )}
      <Totals clients={clients} />
      <AddBillModal open={adding} onClose={() => setAdding(false)} />
    </Card>
  );
}
