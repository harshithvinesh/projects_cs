import { Shapes } from 'lucide-react';
import Card from '../../components/ui/Card';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR } from '../../lib/money';
import { useTopCategories } from './useDashboard';

// Your five biggest spending categories in the chosen period.
export default function TopCategoriesCard({ range }) {
  const top = useTopCategories(range.params);
  const rows = top.data || [];
  const max = rows[0]?.spentPaise || 1;

  return (
    <Card
      className="ov-topcats"
      title={
        <>
          Top <em>categories</em>
        </>
      }
      icon={Shapes}
    >
      {top.isPending ? (
        <>
          <Skeleton width="90%" height={14} />
          <Skeleton width="70%" height={14} />
          <Skeleton width="50%" height={14} />
        </>
      ) : top.isError ? (
        <ErrorState compact error={top.error} onRetry={top.refetch} />
      ) : !rows.length ? (
        <EmptyState title="No spending in this period yet" />
      ) : (
        <ol className="topcats">
          {rows.map((c) => (
            <li key={c.categoryId ?? 'none'} className="topcats__row">
              <span className="topcats__name">{c.name}</span>
              <span className="num topcats__amount">{formatINR(c.spentPaise)}</span>
              <span className="topcats__bar" aria-hidden="true">
                <i style={{ width: `${Math.max(4, Math.round((c.spentPaise / max) * 100))}%` }} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
