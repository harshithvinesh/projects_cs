import { ShoppingBag } from 'lucide-react';
import Card from '../../components/ui/Card';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR, formatMethod } from '../../lib/money';
import { formatDay } from '../../lib/dates';
import { useLatestPurchase } from './useDashboard';
import InstantPhoto from './InstantPhoto';

// A loose, slightly overshooting loop, like a pen circling the number.
const CIRCLE = (() => {
  const pts = [];
  for (let k = 0; k <= 44; k += 1) {
    const t = -0.5 + (k / 44) * (Math.PI * 2 + 0.85);
    const wob = 1 + 0.05 * Math.sin(3 * t + 1) + (k / 44) * 0.07;
    pts.push(`${(100 + Math.cos(t) * 92 * wob).toFixed(1)},${(52 + Math.sin(t) * 40 * wob - (k / 44) * 4).toFixed(1)}`);
  }
  return `M${pts.join(' L')}`;
})();

export default function LatestPurchaseCard({ onAdd }) {
  const latest = useLatestPurchase();
  const p = latest.data;

  return (
    <Card
      className="ov-latest"
      title={
        <>
          Latest <em>purchase</em>
        </>
      }
      icon={ShoppingBag}
    >
      {latest.isPending ? (
        <>
          <Skeleton width="60%" height={48} />
          <Skeleton width="80%" height={14} />
        </>
      ) : latest.isError ? (
        <ErrorState compact error={latest.error} onRetry={latest.refetch} />
      ) : !p ? (
        <EmptyState
          icon={ShoppingBag}
          title="Nothing bought yet"
          action={
            <button type="button" className="mini-btn" onClick={onAdd}>
              ADD AN EXPENSE
            </button>
          }
        />
      ) : (
        <div className="latest latest--photo">
          <InstantPhoto key={p.id} purchase={p} />
          <p className="mono">
            {formatDay(p.date)}
            {p.method && ` · ${formatMethod(p.method)}`}
          </p>
          <p className="latest__amount num">
            {formatINR(p.amountPaise)}
            <svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
              <path d={CIRCLE} pathLength="1" className="latest__circle" />
            </svg>
          </p>
          <p className="latest__title">{p.title}</p>
          <div className="latest__tags">{p.category && <span className="chip">{p.category.name}</span>}</div>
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
