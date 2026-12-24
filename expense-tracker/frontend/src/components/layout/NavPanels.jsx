// What the navigation grows into (demo: docs/design/mood-demos/nav-blend.html): a quick look at each page,
// the Add choices, and the menu with the page names in the serif. Shared by the top bar (NavIsland) and the
// phone bar (TabBar). A panel's data loads the first time it opens.
import { NavLink } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, CalendarPlus, Eye, EyeOff, LogOut, Moon, SlidersHorizontal, Sun } from 'lucide-react';
import { useRoles } from '../../app/useRoles';
import { keys, transactionsApi } from '../../api';
import { useBudgetNumbers } from '../../features/dashboard/useBudget';
import { useOwed, useYear } from '../../features/dashboard/useDashboard';
import { useTrades } from '../../features/trades/useTrades';
import { MONTH_ORDER, keptPct } from '../../lib/analytics';
import { formatINR } from '../../lib/money';
import { percentOf, roundINR } from '../../lib/trades';
import Avatar from '../ui/Avatar';

const ADD_CHOICES = [
  { mode: 'EXPENSE', label: 'Expense', icon: ArrowUpRight },
  { mode: 'INCOME', label: 'Income', icon: ArrowDownLeft },
  { mode: 'CONSULTATION', label: 'Session', icon: CalendarPlus },
];

const DAY = 24 * 60 * 60 * 1000;
const Money = ({ paise }) => <span className="num">{formatINR(paise)}</span>;

/** A pen line under a word, drawn in the mood's tint (CSS animates it in). */
export function PenLine() {
  return (
    <svg className="navp-pen" viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true">
      <path pathLength="1" d="M1 9C20 6 38 11 55 8S86 5 99 7" />
    </svg>
  );
}

const useLatestTx = () =>
  useQuery({ queryKey: [...keys.transactions, 'nav-latest'], queryFn: async () => (await transactionsApi.list({ limit: 3 })).data });

function owedOf(rows = []) {
  return rows.map((c) => ({ ...c, duePaise: c.feePaise - (c.tdsPaise ?? 0), days: Math.max(0, Math.floor((Date.now() - new Date(c.date)) / DAY)) }));
}

const Wait = ({ q }) => <p className="navp-soft">{q.isError ? 'Couldn’t load this just now.' : 'Loading…'}</p>;

function OverviewPeek() {
  const b = useBudgetNumbers();
  if (b.loading || b.error) return <Wait q={{ isError: Boolean(b.error) }} />;
  if (b.budgetPaise == null) {
    return (
      <>
        <p className="navp-big"><Money paise={b.earnedPaise} /> <em>earned this month</em></p>
        <p className="navp-soft">Spent <Money paise={b.spentPaise} />. Set a budget on the Overview to see what’s left.</p>
      </>
    );
  }
  const left = b.budgetPaise - b.committedPaise;
  const used = b.budgetPaise > 0 ? Math.min(1, b.committedPaise / b.budgetPaise) : 1;
  return (
    <>
      <p className="navp-big">
        <Money paise={Math.abs(left)} /> <em>{left >= 0 ? 'left this month' : 'over this month'}</em>
      </p>
      <div className={`navp-tank${left < 0 ? ' is-over' : ''}`}>
        <svg viewBox="0 0 300 34" preserveAspectRatio="none" style={{ width: `${used * 100}%` }} aria-hidden="true">
          <path d="M0 7q19-7 38 0t38 0 38 0 38 0 38 0 38 0 38 0 34 0V34H0Z" />
        </svg>
      </div>
      <p className="navp-soft">
        Spent <Money paise={b.spentPaise} />, bills due <Money paise={Math.max(0, b.duePaise)} />
      </p>
    </>
  );
}

const SIGN = { INCOME: '+', EXPENSE: '−', TRANSFER: '' };
function TransactionsPeek() {
  const q = useLatestTx();
  if (!q.data) return <Wait q={q} />;
  if (!q.data.length) return <p className="navp-soft">Nothing here yet. Add your first one with +.</p>;
  return q.data.map((t) => (
    <p key={t.id} className="navp-line">
      <span>{t.title}</span>
      <span className="num">{SIGN[t.type]}{formatINR(t.amountPaise)}</span>
    </p>
  ));
}

function ClientsPeek() {
  const q = useOwed();
  if (!q.data) return <Wait q={q} />;
  const rows = owedOf(q.data);
  if (!rows.length) return <p className="navp-big"><em>Everyone has paid.</em></p>;
  const total = rows.reduce((s, c) => s + c.duePaise, 0);
  return (
    <>
      <p className="navp-big"><Money paise={total} /> <em>still owed to you</em></p>
      {rows.slice(0, 3).map((c) => (
        <p key={c.id} className="navp-line">
          <span>
            {c.client.name} <span className={c.days > 7 ? 'navp-late' : 'navp-soft'}>{c.days > 7 ? `${c.days} days late` : `${c.days} ${c.days === 1 ? 'day' : 'days'}`}</span>
          </span>
          <Money paise={c.duePaise} />
        </p>
      ))}
    </>
  );
}

const gainOf = (h) => percentOf(h.valuePaise - h.investedPaise, h.investedPaise);

function TradesPeek() {
  const q = useTrades();
  if (!q.data) return <Wait q={q} />;
  const { holdings, totals } = q.data;
  if (!holdings.length) return <p className="navp-soft">No trades yet. Add your first buy on the page.</p>;
  return (
    <>
      <p className="navp-big"><span className="num">{roundINR(totals.valuePaise)}</span> <em>worth now</em></p>
      {holdings.filter((h) => h.heldMilli > 0).slice(0, 3).map((h) => (
        <p key={h.id} className="navp-line">
          <span>{h.name}</span>
          <span className="num">{gainOf(h)}</span>
        </p>
      ))}
    </>
  );
}

function AnalyticsPeek() {
  const q = useYear();
  if (!q.data) return <Wait q={q} />;
  const { totals, months, monthsIn } = q.data;
  const pct = keptPct(totals.earnedPaise, totals.spentPaise);
  const shown = months.slice(0, Math.max(1, monthsIn));
  return (
    <>
      <p className="navp-big">{pct == null ? <em>Nothing this year yet</em> : <>{pct}% <em>kept this year</em></>}</p>
      <ul className="navp-months">
        {shown.map((m, i) => {
          const p = keptPct(m.earnedPaise, m.spentPaise);
          return (
            <li key={MONTH_ORDER[i]} className={i === shown.length - 1 ? 'is-now' : ''}>
              <i style={{ height: `${Math.max(4, Math.min(100, p ?? 0) * 0.68)}px` }} className={p != null && p < 0 ? 'is-over' : ''} />
              {MONTH_ORDER[i][0]}
            </li>
          );
        })}
      </ul>
    </>
  );
}

const PEEKS = { '/': OverviewPeek, '/transactions': TransactionsPeek, '/clients': ClientsPeek, '/trades': TradesPeek, '/analytics': AnalyticsPeek };

/** The quick look at one page, under its name. */
export function PagePeek({ page }) {
  const Body = PEEKS[page.to];
  return (
    <>
      <h2 className="navp-name">
        {page.label}
        <PenLine />
      </h2>
      {Body && <Body />}
    </>
  );
}

export function AddPicks({ onPick, firstRef }) {
  const { clients } = useRoles();
  return (
    <div className="navp-picks">
      {ADD_CHOICES.filter((c) => clients || c.mode !== 'CONSULTATION').map(({ mode, label, icon: Icon }, i) => (
        <button key={mode} ref={i === 0 ? firstRef : null} type="button" onClick={() => onPick(mode)}>
          <Icon size={22} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

/** One short note beside each page name in the menu. */
function useNotes() {
  const { trades } = useRoles();
  const book = useTrades(trades);
  const b = useBudgetNumbers();
  const tx = useLatestTx();
  const owed = useOwed();
  const year = useYear();
  const left = b.budgetPaise == null ? null : b.budgetPaise - b.committedPaise;
  const owedTotal = owed.data ? owedOf(owed.data).reduce((s, c) => s + c.duePaise, 0) : null;
  const kept = year.data ? keptPct(year.data.totals.earnedPaise, year.data.totals.spentPaise) : null;
  return {
    '/': left == null ? (b.loading ? null : 'no budget yet') : <><Money paise={Math.abs(left)} /> {left >= 0 ? 'left' : 'over'}</>,
    '/transactions': tx.data?.[0]?.title ?? null,
    '/clients': owedTotal == null ? null : owedTotal ? <><Money paise={owedTotal} /> owed</> : 'all paid',
    '/trades': book.data ? (book.data.holdings.length ? <><span className="num">{roundINR(book.data.totals.valuePaise)}</span> now</> : 'no trades yet') : null,
    '/analytics': kept == null ? null : `${kept}% kept`,
  };
}

/**
 * The menu: every page in the serif with a note, then profile, Settings and the quick switches.
 * onGo(event, to, end) is called for every link.
 */
export function NavMenu({ pages, user, theme, onTheme, hidden, onHidden, onLogout, onGo, firstRef }) {
  const notes = useNotes();
  return (
    <>
      <ul className="navp-links">
        {pages.map((p, i) => (
          <li key={p.to} style={{ '--i': i }}>
            <NavLink ref={i === 0 ? firstRef : null} to={p.to} end={p.end} onClick={(e) => onGo(e, p.to, p.end)}>
              <b>
                {p.label}
                <PenLine />
              </b>
              <small>{notes[p.to]}</small>
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="navp-foot" style={{ '--i': pages.length }}>
        {user && (
          <NavLink to="/profile" className="navp-avatar" aria-label="Your profile" title="Your profile" onClick={(e) => onGo(e, '/profile')}>
            <Avatar user={user} size={40} />
          </NavLink>
        )}
        <NavLink to="/settings" className="navp-pill" onClick={(e) => onGo(e, '/settings')}>
          <SlidersHorizontal size={17} aria-hidden="true" />
          Settings
        </NavLink>
        <button type="button" className="navp-pill navp-round navp-push" onClick={onHidden} aria-pressed={hidden} aria-label={hidden ? 'Show amounts' : 'Hide amounts'} title={hidden ? 'Show amounts' : 'Hide amounts'}>
          {hidden ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
        <button type="button" className="navp-pill navp-round" onClick={onTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <button type="button" className="navp-pill navp-round" onClick={onLogout} aria-label="Log out" title="Log out">
          <LogOut size={17} />
        </button>
      </div>
    </>
  );
}
