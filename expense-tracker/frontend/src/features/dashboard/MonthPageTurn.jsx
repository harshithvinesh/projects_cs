import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { useCurrentUser } from '../../app/useAuth';
import { useRoles } from '../../app/useRoles';
import { effectsAllowed } from '../../lib/celebrate';
import { istDayKey, periodRange } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { closingLine, createPageTurn, monthKey } from '../../lib/pageTurn';
import { useBudgetMonths } from './useBudget';
import { useSummary, useTopCategories } from './useDashboard';
import './monthTurn.css';

// The first time the Overview opens in a new month, last month waits on top as a closed notebook page
// with a short recap; turning it shows the new month's page (DESIGN.md, Motion). Remembered on this
// device per account; the demo account sees it once per tab. A button beside Edit layout opens it again
// any time this month.
const IST = 'Asia/Kolkata';
const fmt = (opts) => new Intl.DateTimeFormat('en-IN', { timeZone: IST, ...opts });
const monthName = fmt({ month: 'long' });
const stampDate = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
const amount = (p) => formatINR(p).replace(/\.00$/, '');

function seenStore(user) {
  if (!user) return null;
  const store = user.isDemo ? sessionStorage : localStorage;
  const key = `kym:page-turn:${user.id}`;
  return { get: () => store.getItem(key), set: (v) => store.setItem(key, v) };
}

export default function MonthPageTurn() {
  const { data: user } = useCurrentUser();
  const [now] = useState(() => new Date());
  const [range] = useState(() => periodRange('last', now).params);
  const [dismissed, setDismissed] = useState(false);
  const [reopened, setReopened] = useState(false);
  const store = seenStore(user);
  const month = monthKey(now);
  const due = Boolean(store) && store.get() !== month && !dismissed;

  const last = useSummary(range);
  const cats = useTopCategories(range, 2);
  const thisMonth = useSummary();
  const budgets = useBudgetMonths();
  const s = last.data;
  const empty = s && !s.earnedPaise && !s.spentPaise && !s.consultations;
  const loaded = s && !empty && !last.isPlaceholderData && cats.data && thisMonth.data && budgets.data;
  const open = loaded && (due || reopened);

  // nothing happened last month (or a brand-new account): nothing to close, so just note the month
  useEffect(() => {
    if (due && empty) store.set(month);
  }, [due, empty, store, month]);

  const close = useCallback(() => {
    seenStore(user)?.set(month);
    setDismissed(true);
    setReopened(false);
  }, [user, month]);

  if (!loaded) return null;
  return (
    <>
      <button type="button" className="btn btn--secondary btn--sm" onClick={() => setReopened(true)} disabled={open}>
        <BookOpen size={16} aria-hidden="true" />
        <span>{monthName.format(new Date(range.from))}&rsquo;s page</span>
      </button>
      {open && (
        <Book now={now} range={range} last={s} cats={cats.data} thisMonth={thisMonth.data} budgetPaise={budgets.data.at(-1)?.amountPaise ?? null} onClose={close} />
      )}
    </>
  );
}

function Book({ now, range, last, cats, thisMonth, budgetPaise, onClose }) {
  const { clients } = useRoles();
  const dialog = useRef(null);
  const leaf = useRef(null);
  const under = useRef(null);
  const turner = useRef(null);

  useEffect(() => {
    const d = dialog.current;
    d.showModal();
    const finish = () => {
      d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' }).finished.finally(() => {
        d.close();
        onClose();
      });
    };
    turner.current = createPageTurn({ leaf: leaf.current, under: under.current, onDone: finish, animate: effectsAllowed() });
    leaf.current.focus();
    return () => turner.current?.destroy();
  }, [onClose]);

  const from = new Date(range.from);
  const lastDay = new Date(new Date(range.to).getTime() - 1);
  const before = new Date(from.getTime() - 86400000);
  const keptPct = last.earnedPaise > 0 ? Math.round((last.savedPaise / last.earnedPaise) * 100) : null;
  const [line1, line2] = closingLine(keptPct);
  const day = Number(istDayKey(now).slice(8));
  const notes = [];
  if (cats.length) notes.push(cats.length > 1 ? `Most went to ${cats[0].name}, then ${cats[1].name}` : `Most went to ${cats[0].name}`);
  if (clients && last.consultations) notes.push(`${last.consultations} session${last.consultations === 1 ? '' : 's'} with ${last.clients} client${last.clients === 1 ? '' : 's'}`);
  const change = last.change?.earned;
  if (change) notes.push(`Earned ${Math.abs(Math.round(change))}% ${change > 0 ? 'more' : 'less'} than ${monthName.format(before)}`);

  return (
    <dialog
      ref={dialog}
      className="pt"
      aria-label={`${monthName.format(from)}, closed`}
      onCancel={(e) => {
        e.preventDefault();
        turner.current?.turn();
      }}
    >
      <div className="pt__book">
        <section className="pt__page pt__page--new" ref={under} aria-label={`${monthName.format(now)}`}>
          <i className="pt-shade" />
          <div className="pt__date mono">
            <span>{stampDate.format(now).toUpperCase()}</span>
            <span>PAGE {istDayKey(now).slice(5, 7) * 1}</span>
          </div>
          <h2 className="pt__title">
            {monthName.format(now)}, <em>day {day === 1 ? 'one' : day}.</em>
          </h2>
          <div className="pt__rows">
            {budgetPaise !== null && (
              <p className="pt__row">
                <span>Budget</span>
                <span className="num">{amount(budgetPaise)}</span>
              </p>
            )}
            <p className="pt__row">
              <span>Spent so far</span>
              <span className="num">{amount(thisMonth.spentPaise)}</span>
            </p>
            <p className="pt__row">
              <span>Earned so far</span>
              <span className="num">{amount(thisMonth.earnedPaise)}</span>
            </p>
          </div>
          <p className="pt__note">
            <span className="pt__caret" />
          </p>
        </section>

        <div ref={leaf} className="pt__leaf" role="button" tabIndex={0} aria-label={`${monthName.format(from)}, closed. Turn the page`}>
          <section className="pt__page leaf__front">
            <i className="pt-shade" />
            <div className="pt__date mono">
              <span>{stampDate.format(lastDay).toUpperCase()}</span>
              <span>PAGE {istDayKey(from).slice(5, 7) * 1}</span>
            </div>
            <h2 className="pt__title">
              {monthName.format(from)}, <em>closed.</em>
            </h2>
            <div className="pt__rows">
              <p className="pt__row">
                <span>Earned</span>
                <span className="num">{amount(last.earnedPaise)}</span>
              </p>
              <p className="pt__row">
                <span>Spent</span>
                <span className="num">{amount(last.spentPaise)}</span>
              </p>
              {keptPct !== null && (
                <p className="pt__row">
                  <span>Kept</span>
                  <span className={`pt__kept ${keptPct < 0 ? 'is-neg' : ''}`}>
                    {keptPct}%
                    <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M88 9 C 70 -2, 18 0, 6 14 C -4 28, 28 40, 62 37 C 92 34, 102 20, 84 6" />
                    </svg>
                  </span>
                </p>
              )}
            </div>
            <ul className="pt__notes">
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
            <p className="pt__hand">
              {line1}
              <br />
              {line2}
            </p>
            <span className="pt__stamp">CLOSED</span>
            <i className="pt__ear" aria-hidden="true" />
          </section>
          <section className="pt__page leaf__back" aria-hidden="true">
            <i className="pt-shade" />
            <p className="pt__back-note">{monthName.format(from)}</p>
          </section>
        </div>
      </div>
      <div className="pt__actions">
        <button type="button" className="btn btn--primary" onClick={() => turner.current?.turn()}>
          Turn the page
        </button>
      </div>
    </dialog>
  );
}
