import { Link } from 'react-router';
import { Receipt } from 'lucide-react';
import Card from '../../components/ui/Card';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR } from '../../lib/money';
import { formatDay } from '../../lib/dates';
import { useBiggestThisWeek, useRecentPurchases } from './useDashboard';
import Highlight, { HighlightNote } from '../../components/ui/Highlight';

// 30 daily totals → a tiny line. Pure SVG: cheap enough for every row.
function Sparkline({ values, label }) {
  if (!values) return <span className="mono">—</span>;
  const w = 88;
  const h = 24;
  const max = Math.max(...values, 1);
  const step = w / (values.length - 1);
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`).join(' ');
  return (
    <svg className="spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
      <polyline points={points} />
    </svg>
  );
}

function itemsLabel(items) {
  if (!items?.length) return null;
  const names = items.map((i) => i.name);
  return names.length <= 2 ? names.join(', ') : `${names.slice(0, 2).join(', ')} +${names.length - 2} more`;
}

export default function RecentPurchases({ onAdd }) {
  const recent = useRecentPurchases(6);
  const rows = recent.data || [];
  const biggest = useBiggestThisWeek();

  return (
    <Card
      className="ov-recent"
      title={
        <>
          Recent <em>purchases</em>
        </>
      }
      icon={Receipt}
      action={
        <Link to="/transactions?type=EXPENSE" className="mini-btn">
          SEE ALL
        </Link>
      }
    >
      {recent.isPending ? (
        <div className="stack">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} height={36} radius={10} />
          ))}
        </div>
      ) : recent.isError ? (
        <ErrorState error={recent.error} onRetry={recent.refetch} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No purchases yet"
          action={
            <button type="button" className="mini-btn" onClick={onAdd}>
              ADD YOUR FIRST EXPENSE
            </button>
          }
        >
          Everything you buy shows up here with a 30-day trend for its category.
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table recent-table">
            <caption className="visually-hidden">Your most recent purchases</caption>
            <thead>
              <tr>
                <th scope="col">Purchase</th>
                <th scope="col">Category</th>
                <th scope="col" className="hide-sm">
                  Date
                </th>
                <th scope="col" className="ta-right">
                  Amount
                </th>
                <th scope="col" className="ta-right hide-sm">
                  30 days
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <span className="recent-table__title">{p.title}</span>
                    {itemsLabel(p.items) && <span className="recent-table__items">{itemsLabel(p.items)}</span>}
                    {p.id === biggest && (
                      <span className="recent-table__items">
                        <HighlightNote />
                      </span>
                    )}
                  </td>
                  <td>
                    <span className="chip">{p.category?.name || 'None'}</span>
                  </td>
                  <td className="mono hide-sm">{formatDay(p.date)}</td>
                  <td className="ta-right num recent-table__amount">
                    {p.id === biggest ? <Highlight>{formatINR(p.amountPaise)}</Highlight> : formatINR(p.amountPaise)}
                  </td>
                  <td className="ta-right hide-sm">
                    <Sparkline values={p.spark} label={p.category ? `${p.category.name} spending over the last 30 days` : 'No category trend'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
