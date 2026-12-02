import { Receipt } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR } from '../../lib/money';
import { formatDay } from '../../lib/dates';
import { useRecentPurchases } from './useDashboard';

// 30 daily totals → a tiny line. Pure SVG: cheap enough for every row.
function Sparkline({ values, label }) {
  if (!values) return <span className="spark spark--none">—</span>;
  const w = 96;
  const h = 28;
  const max = Math.max(...values, 1);
  const step = w / (values.length - 1);
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`).join(' ');
  return (
    <svg className="spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
      <polyline points={points} fill="none" stroke="var(--chart-1)" strokeWidth="1.75" strokeLinejoin="round" />
    </svg>
  );
}

function itemsLabel(items) {
  if (!items?.length) return null;
  const names = items.map((i) => i.name);
  return names.length <= 2 ? names.join(', ') : `${names.slice(0, 2).join(', ')} +${names.length - 2} more`;
}

export default function RecentPurchases({ onAdd }) {
  const recent = useRecentPurchases(8);
  const rows = recent.data || [];

  return (
    <Card title="Recent purchases" className="recent">
      {recent.isPending ? (
        <div className="recent__loading">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} height={52} radius={16} />
          ))}
        </div>
      ) : recent.isError ? (
        <ErrorState error={recent.error} onRetry={recent.refetch} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No purchases yet"
          action={
            <Button size="sm" onClick={onAdd}>
              Add your first expense
            </Button>
          }
        >
          Everything you buy shows up here with a 30-day trend for its category.
        </EmptyState>
      ) : (
        <table className="recent__table">
          <caption className="visually-hidden">Your most recent purchases</caption>
          <thead>
            <tr>
              <th scope="col">Purchase</th>
              <th scope="col">Category</th>
              <th scope="col">Date</th>
              <th scope="col" className="ta-right">
                Amount
              </th>
              <th scope="col" className="ta-right">
                Category, 30 days
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="recent__name" data-label="Purchase">
                  <span className="recent__title">{p.title}</span>
                  {itemsLabel(p.items) && <span className="recent__items">{itemsLabel(p.items)}</span>}
                </td>
                <td data-label="Category">
                  <span className="chip">{p.category?.name || 'Uncategorised'}</span>
                </td>
                <td data-label="Date" className="recent__date">
                  {formatDay(p.date)}
                </td>
                <td data-label="Amount" className="ta-right num recent__amount">
                  {formatINR(p.amountPaise)}
                </td>
                <td data-label="Trend" className="ta-right">
                  <Sparkline
                    values={p.spark}
                    label={p.category ? `${p.category.name} spending over the last 30 days` : 'No category trend'}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
