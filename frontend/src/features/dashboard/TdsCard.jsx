import { ArrowUpRight, Landmark } from 'lucide-react';
import Card from '../../components/ui/Card';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR } from '../../lib/money';
import { periodRange } from '../../lib/dates';
import { useTds } from './useDashboard';

// PRD F13: TDS clients deducted this financial year, to check against Form 26AS / AIS.
// Always the current FY (April–March), whatever period the Overview shows. An estimate to check, never a filing.
const PORTAL = 'https://www.incometax.gov.in/';

export default function TdsCard() {
  const fy = periodRange('fy');
  const tds = useTds(fy.params);
  const rows = (tds.data?.clients || []).slice(0, 5);

  return (
    <Card
      className="ov-tds"
      title={
        <>
          TDS · <em>{fy.label}</em>
        </>
      }
      icon={Landmark}
    >
      {tds.isPending ? (
        <>
          <Skeleton width="50%" height={28} />
          <Skeleton width="90%" height={14} />
          <Skeleton width="70%" height={14} />
        </>
      ) : tds.isError ? (
        <ErrorState compact error={tds.error} onRetry={tds.refetch} />
      ) : !tds.data.totalPaise ? (
        <EmptyState title="No TDS deducted this year">Paid sessions where a client deducted TDS add up here.</EmptyState>
      ) : (
        <>
          <p className="tds__total">
            <strong className="num">{formatINR(tds.data.totalPaise)}</strong> <span>claimable</span>
          </p>
          <ol className="tds__list">
            {rows.map((c) => (
              <li key={c.clientId} className="tds__row">
                <span className="tds__name">{c.name}</span>
                <span className="num">{formatINR(c.tdsPaise)}</span>
              </li>
            ))}
          </ol>
          <a className="tds__link" href={PORTAL} target="_blank" rel="noreferrer">
            Check against Form 26AS / AIS
            <ArrowUpRight size={14} aria-hidden="true" />
            <span className="visually-hidden">(opens the income-tax portal in a new tab)</span>
          </a>
        </>
      )}
    </Card>
  );
}
