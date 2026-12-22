import { useEffect, useRef, useState } from 'react';
import { Plus, Repeat } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { useMood } from '../../app/useMood';
import { useStampMotion } from '../../components/ui/useStampMotion';
import { errorMessage } from '../../api/client';
import { formatINR } from '../../lib/money';
import { daysUntil, formatDay } from '../../lib/dates';
import { useBills, useSubscriptionMutations } from './useDues';
import AddBillModal from './AddBillModal';
import { SCENES } from './subscriptionScenes';
import './subscriptions.css';

// F33 Subscriptions (demo: docs/design/mood-demos/subscriptions-seasons.html): one drawing per mood for each bill
// marked as a subscription. Dearer ones move faster, the ground is the total, and turning one off stops it.
const SHOW = 4;
const NEAR_DAYS = 3;
const RING_MS = 700;
const SUNK = 22; // the ground is at least this deep (px), so it hides what fell on it

const yearly = (b) => b.amountPaise * (b.repeat === 'YEARLY' ? 1 : 12);
const total = (list) => list.reduce((sum, b) => sum + yearly(b), 0);
const rupees = (paise) => formatINR(Math.round(paise / 100) * 100);

function renewal(days, iso) {
  if (days < 0) return `Unpaid since ${formatDay(iso)}`;
  if (days === 0) return 'Renews today';
  return days > 30 ? `Renews ${formatDay(iso)}` : `Renews in ${days} ${days === 1 ? 'day' : 'days'}`;
}

/** Lets one fall every `ms`. When it stops (`ms` null), the last one falls right away. */
function useDrip(ms, scene) {
  const drip = useRef(null);
  const ring = useRef(null);
  useEffect(() => {
    if (!ms) return undefined;
    const go = 1 - (scene.fall ?? 0) / ms;
    const timing = { duration: ms, iterations: Infinity, delay: -Math.random() * ms };
    const far = drip.current.parentElement.clientHeight - scene.y - SUNK;
    const moves = [drip.current.animate(scene.move(far, go), timing)];
    if (scene.ring) {
      moves.push(
        ring.current.animate(
          [
            { transform: 'scale(.1)', opacity: 0.9 },
            { transform: 'scale(1)', opacity: 0, offset: RING_MS / ms },
            { transform: 'scale(1)', opacity: 0 },
          ],
          timing,
        ),
      );
    }
    return () =>
      moves.forEach((move) => {
        if (!scene.fall) return move.cancel();
        const { progress, currentIteration } = move.effect.getComputedTiming();
        move.effect.updateTiming({ iterations: (currentIteration ?? 0) + 1 });
        if (progress < go) move.currentTime += (go - progress) * ms;
        return undefined;
      });
  }, [ms, scene]);
  return { drip, ring };
}

function Tap({ bill, scene, dear, moving, busy, onTurn, onRemove }) {
  const [confirming, setConfirming] = useState(false);
  const off = Boolean(bill.stoppedAt);
  const { drip, ring } = useDrip(off || !moving ? null : Math.round(Math.min(scene.slow, scene.fast / dear)), scene);
  const fall = useRef(null);
  const days = daysUntil(bill.dueDate);
  const near = !off && days <= NEAR_DAYS;
  const turn = () => {
    setConfirming(false);
    if (busy) return;
    // Night owl: a tug on the lamp's cord.
    if (moving) fall.current.querySelector('.sub-pull')?.animate({ transform: ['none', 'translateY(12px)', 'none'] }, 500);
    onTurn(!off);
  };
  return (
    <li className={`tap ${off ? 'is-off' : ''} ${near ? 'is-near' : ''} ${moving ? '' : 'is-still'}`}>
      <div className="tap__info">
        <p className="tap__name" title={bill.title}>
          {bill.title}
        </p>
        <p className="tap__price">
          <span className="num">{formatINR(bill.amountPaise)}</span> a {bill.repeat === 'YEARLY' ? 'year' : 'month'}
        </p>
        <p className="tap__when">
          {off ? (
            <>
              Off, saves <span className="num">{rupees(yearly(bill))}</span> a year
            </>
          ) : (
            renewal(days, bill.dueDate)
          )}
        </p>
        <div className="tap__actions">
          <button type="button" className="link-btn" onClick={turn} aria-label={`Turn ${off ? 'on' : 'off'} ${bill.title}`}>
            {off ? 'Turn on' : 'Turn off'}
          </button>
          {off && (
            <button
              type="button"
              className="link-btn"
              disabled={busy}
              onClick={() => (confirming ? onRemove() : setConfirming(true))}
              aria-label={confirming ? `Really remove ${bill.title}?` : `Remove ${bill.title}`}
            >
              {confirming ? 'Really remove?' : 'Remove'}
            </button>
          )}
        </div>
      </div>
      <div
        ref={fall}
        className="tap__fall"
        aria-hidden="true"
        style={{ '--x': `${scene.x}px`, '--y': `${scene.y}px`, '--glow': 0.12 + 0.43 * dear }}
        onClick={(e) => e.target.closest('.tap__art') && turn()}
      >
        {scene.back}
        {scene.art}
        <div ref={drip} className="tap__bit">
          {scene.bit}
        </div>
        <div className="tap__ground">{scene.ground}</div>
        <div ref={ring} className="tap__ring" />
      </div>
    </li>
  );
}

function Taps({ subs, notice, onNotice }) {
  const moving = useStampMotion();
  const { mood } = useMood();
  const { turn, remove } = useSubscriptionMutations();
  const [all, setAll] = useState(false);
  const [openedAt] = useState(() => new Date().toISOString());
  const running = total(subs.filter((b) => !b.stoppedAt));
  const saved = total(subs) - running;
  // Already off when the page opened: last. One you turn off now stays where it is, so it doesn't jump away.
  const wasOff = (b) => Number(Boolean(b.stoppedAt) && b.stoppedAt < openedAt);
  const sorted = [...subs].sort((a, b) => wasOff(a) - wasOff(b));
  const dearest = Math.max(...subs.map(yearly));
  const level = running ? SUNK + (26 * running) / total(subs) : 0;
  const onError = (err) => onNotice(errorMessage(err, 'Could not change that subscription.'));

  return (
    <>
      <div className="subs__sums">
        <strong className="num">{rupees(running / 12)}</strong>
        <p>
          a month, or <b className="num">{rupees(running)}</b> a year
        </p>
        {saved > 0 && (
          <p className="subs__saved">
            Turned off: <b className="num">{rupees(saved)}</b> a year saved
          </p>
        )}
        {notice && (
          <p className="subs__notice" role="status">
            {notice}
          </p>
        )}
        {subs.length > SHOW && (
          <button type="button" className="link-btn subs__all" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'Show fewer' : `See all ${subs.length}`}
          </button>
        )}
      </div>
      <ul
        className={`taps taps--${mood.toLowerCase()}`}
        style={{ '--level': `${level}px`, '--share': `${(45 * running) / total(subs)}%` }}
      >
        {(all ? sorted : sorted.slice(0, SHOW)).map((b) => (
          <Tap
            key={`${mood}-${b.id}`}
            bill={b}
            moving={moving}
            scene={SCENES[mood]}
            dear={Math.sqrt(yearly(b) / dearest)} // 1 for the dearest, less for the rest
            busy={(turn.isPending && turn.variables.id === b.id) || (remove.isPending && remove.variables === b.id)}
            onTurn={(stopped) => {
              onNotice(stopped ? `${b.title} is off here only. Cancel it with them too.` : null);
              turn.mutate({ id: b.id, stopped }, { onError });
            }}
            onRemove={() => {
              onNotice(null);
              remove.mutate(b.id, { onError });
            }}
          />
        ))}
      </ul>
    </>
  );
}

export default function SubscriptionsCard() {
  const bills = useBills();
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState(null);
  const subs = (bills.data || []).filter((b) => b.subscription);
  return (
    <Card
      className="subs"
      label="Your subscriptions"
      icon={Repeat}
      title={
        <>
          Your <em>subscriptions</em>
        </>
      }
      action={
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => setAdding(true)} aria-label="Add a subscription">
          Add
        </Button>
      }
    >
      {bills.isPending ? (
        <Skeleton height={160} radius={12} />
      ) : bills.isError ? (
        <ErrorState compact error={bills.error} onRetry={bills.refetch} />
      ) : subs.length === 0 ? (
        <EmptyState
          title="No subscriptions yet"
          action={
            <Button size="sm" onClick={() => setAdding(true)}>
              Add a subscription
            </Button>
          }
        >
          Netflix, phone, cloud storage: add what renews by itself and see what it adds up to.
        </EmptyState>
      ) : (
        <Taps subs={subs} notice={notice} onNotice={setNotice} />
      )}
      <AddBillModal open={adding} onClose={() => setAdding(false)} subscription />
    </Card>
  );
}
