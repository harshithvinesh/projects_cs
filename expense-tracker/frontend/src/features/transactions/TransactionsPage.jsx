import { useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import { List, Plus, Search, Trash2 } from 'lucide-react';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { errorMessage } from '../../api/client';
import { formatINR, formatMethod } from '../../lib/money';
import { formatDayLong, istDayKey } from '../../lib/dates';
import { useDeleteTransaction, useTransactionList } from './useTransactions';
import RowTide from '../../components/ui/RowTide';
import Highlight, { HighlightNote } from '../../components/ui/Highlight';
import { useBiggestThisWeek } from '../dashboard/useDashboard';
import { useRoles } from '../../app/useRoles';
import SideSwitch from './SideSwitch';
import { useTearDelete } from './useTearDelete';
import '../../components/ui/tearOut.css';
import './transactions.css';

const TYPES = [
  ['', 'All'],
  ['EXPENSE', 'Spent'],
  ['INCOME', 'Earned'],
  ['TRANSFER', 'Transfers'],
];
const SIGN = { INCOME: '+', EXPENSE: '−', TRANSFER: '' };
const SOURCE = { AI_TEXT: 'Added by AI', RECEIPT: 'From receipt', STATEMENT: 'From statement', SMS: 'From SMS' };

function useDebounced(value, ms) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export default function TransactionsPage() {
  const { openQuickAdd } = useOutletContext();
  const { clients } = useRoles(); // work or personal (F16) is a freelancer feature
  const [params, setParams] = useSearchParams();
  const type = TYPES.some(([t]) => t === params.get('type')) ? params.get('type') : '';
  const [search, setSearch] = useState(params.get('q') || '');
  const q = useDebounced(search.trim(), 300);
  const biggest = useBiggestThisWeek();
  const list = useTransactionList({ type, q });
  const remove = useDeleteTransaction();
  const { hidden, toast, backId, tear, undo } = useTearDelete(remove.mutate);

  useEffect(() => {
    setParams(
      (p) => {
        if (q) p.set('q', q);
        else p.delete('q');
        return p;
      },
      { replace: true },
    );
  }, [q, setParams]);

  const setType = (t) =>
    setParams(
      (p) => {
        if (t) p.set('type', t);
        else p.delete('type');
        return p;
      },
      { replace: true },
    );

  // Group by IST calendar day, newest first (the API already sorts by date desc).
  const groups = useMemo(() => {
    const rows = list.data?.pages.flatMap((page) => page.data) ?? [];
    const out = [];
    for (const t of rows) {
      if (hidden.has(t.id)) continue;
      const key = istDayKey(t.date);
      if (out.at(-1)?.key !== key) out.push({ key, label: formatDayLong(t.date), rows: [] });
      out.at(-1).rows.push(t);
    }
    return out;
  }, [list.data, hidden]);

  // Tear-out delete with a 5 s Undo before anything is sent.
  function onDelete(t, e) {
    const linked = t.fingerprint?.startsWith('consultation:');
    const text = linked ? `Deleted ${t.title}. Its session goes back to unpaid.` : `Deleted ${t.title}`;
    tear(t.id, e.currentTarget.closest('li'), text);
  }

  return (
    <div className="tx">
      <header className="page-head">
        <div>
          <h1 className="page-head__title">
            Every <em>rupee.</em>
          </h1>
        </div>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => openQuickAdd(type === 'INCOME' ? 'INCOME' : 'EXPENSE')}>
          <Plus size={16} aria-hidden="true" />
          <span>Add</span>
        </button>
      </header>

      <div className="tx__filters">
        <div className="chips" role="group" aria-label="Type">
          {TYPES.map(([value, label]) => (
            <button key={label} type="button" className="chip-btn" aria-pressed={type === value} onClick={() => setType(value)}>
              {label}
            </button>
          ))}
        </div>
        <label className="search">
          <Search size={16} aria-hidden="true" />
          <span className="visually-hidden">Search transactions</span>
          <input type="search" placeholder="Search title, shop or note" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={80} />
        </label>
      </div>

      {remove.isError && (
        <p className="form-error" role="alert">
          {errorMessage(remove.error, 'Could not delete that transaction.')}
        </p>
      )}

      <section className="card tx__list" aria-label="Transactions" aria-busy={list.isFetching}>
        {list.isPending ? (
          <div className="stack">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} height={40} radius={10} />
            ))}
          </div>
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={list.refetch} />
        ) : groups.length === 0 ? (
          <EmptyState icon={List} title={q || type ? 'Nothing matches' : 'No transactions yet'}>
            {q || type ? 'Try another search or type.' : 'Add an expense or some income to get started.'}
          </EmptyState>
        ) : (
          groups.map((g) => (
            <div key={g.key} className="tx__group">
              <h2 className="mono tx__day">{g.label}</h2>
              <ul className="tx__rows">
                {g.rows.map((t) => (
                  <li key={t.id} className={`tx__row tide-row${backId === t.id ? ' tear-back' : ''}`}>
                    <RowTide seed={t.id} />
                    <div className="tx__main">
                      <p className="tx__title tide-flip">{t.title}</p>
                      <p className="mono">
                        {[t.merchant, t.method && formatMethod(t.method), SOURCE[t.source]]
                          .filter(Boolean)
                          .join(' · ') || ' '}
                        {t.id === biggest && (
                          <>
                            {' '}
                            <HighlightNote />
                          </>
                        )}
                      </p>
                    </div>
                    <div className="tx__cat">
                      {t.category || t.type === 'TRANSFER' ? (
                        <span className="chip">{t.category?.name || 'Transfer'}</span>
                      ) : (
                        <span className="tx__cat--none">Uncategorised</span>
                      )}
                      {clients && t.type !== 'TRANSFER' && !t.fingerprint?.startsWith('consultation:') && <SideSwitch compact transaction={t} />}
                    </div>
                    <p className={`tx__amount num tx__amount--${t.type.toLowerCase()}`}>
                      {t.id === biggest ? (
                        <Highlight>
                          {SIGN[t.type]}
                          {formatINR(t.amountPaise)}
                        </Highlight>
                      ) : (
                        <>
                          {SIGN[t.type]}
                          {formatINR(t.amountPaise)}
                        </>
                      )}
                    </p>
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm tx__delete"
                      onClick={(e) => onDelete(t, e)}
                      aria-label={`Delete ${t.title}`}
                      title="Delete"
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
        {list.hasNextPage && (
          <button type="button" className="btn btn--secondary btn--sm tx__more" onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>
            {list.isFetchingNextPage ? 'Loading…' : 'Load more'}
          </button>
        )}
      </section>

      {toast && (
        <div className="undo-toast" role="status">
          <span>{toast.text}</span>
          <button type="button" onClick={undo}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
}
