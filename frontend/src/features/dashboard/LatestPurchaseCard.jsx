import { ShoppingBag } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR, formatMethod } from '../../lib/money';
import { formatDay } from '../../lib/dates';
import { useLatestPurchase } from './useDashboard';

export default function LatestPurchaseCard({ onAdd }) {
  const latest = useLatestPurchase();
  const p = latest.data;

  return (
    <Card title="Latest purchase" className="latest">
      {latest.isPending ? (
        <>
          <Skeleton width="60%" height={36} />
          <Skeleton width="80%" height={14} />
        </>
      ) : latest.isError ? (
        <ErrorState compact error={latest.error} onRetry={latest.refetch} />
      ) : !p ? (
        <EmptyState
          icon={ShoppingBag}
          title="Nothing bought yet"
          action={
            <Button size="sm" variant="secondary" onClick={onAdd}>
              Add an expense
            </Button>
          }
        />
      ) : (
        <div className="latest__body">
          <div className="latest__main">
            <p className="latest__amount num">{formatINR(p.amountPaise)}</p>
            <p className="latest__title">{p.title}</p>
            <p className="latest__meta">
              {p.category && <span className="chip">{p.category.name}</span>}
              <span>{formatDay(p.date)}</span>
              {p.method && <span>· {formatMethod(p.method)}</span>}
            </p>
          </div>
          <div className="latest__thumb" aria-hidden="true">
            <ShoppingBag size={40} strokeWidth={1.5} />
          </div>
          {p.items?.length > 0 && (
            <ul className="latest__items">
              {p.items.slice(0, 3).map((item) => (
                <li key={item.id}>
                  <span>
                    {item.name}
                    {item.quantity > 1 && ` ×${item.quantity}`}
                  </span>
                  <span className="num">{formatINR(item.unitPricePaise * item.quantity)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}
