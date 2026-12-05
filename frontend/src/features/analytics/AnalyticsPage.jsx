// Autumn's Analytics page, "Your year" (spec: docs/superpowers/specs/2026-12-06-autumn-analytics-design.md):
// the Indian financial year (April–March) as a pressed-leaf notebook with exact charts under it.
import { useState } from 'react';
import { ErrorState, Skeleton } from '../../components/ui/States';
import { fyLabel } from '../../lib/dates';
import { useYear } from '../dashboard/useDashboard';
import './analytics.css';

export default function AnalyticsPage() {
  const [past, setPast] = useState(false); // false = this FY, true = last FY
  const current = useYear();
  const thisFy = current.data?.fy;
  const year = useYear(past && thisFy ? thisFy - 1 : undefined);
  const data = past ? (year.data?.fy === thisFy - 1 ? year.data : null) : current.data;
  const query = past ? year : current;

  return (
    <div className="analytics">
      <p className="mono overview__crumb">
        Analytics / <b>{thisFy ? fyLabel(past ? thisFy - 1 : thisFy) : 'This FY'}</b>
      </p>
      <div className="an-title">
        <div>
          <h1 className="an-title__h">
            Your <em>year,</em> {past ? 'looking back' : 'so far'}
          </h1>
          {data ? (
            <p className="an-title__sub">
              April to March · {data.monthsIn} {data.monthsIn === 1 ? 'month' : 'months'} in · {data.clients}{' '}
              {data.clients === 1 ? 'client' : 'clients'} · {data.consultations} {data.consultations === 1 ? 'session' : 'sessions'}
            </p>
          ) : (
            <Skeleton width={280} height={16} />
          )}
        </div>
        <div className="chips" role="group" aria-label="Financial year">
          <button type="button" className="chip-btn" aria-pressed={!past} onClick={() => setPast(false)}>
            This FY
          </button>
          <button type="button" className="chip-btn" aria-pressed={past} onClick={() => setPast(true)} disabled={!thisFy}>
            Last FY
          </button>
        </div>
      </div>

      {query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : !data ? (
        <div className="an-loading">
          <Skeleton height={320} radius={22} />
          <Skeleton height={120} radius={22} />
        </div>
      ) : (
        <YearSections data={data} past={past} />
      )}
    </div>
  );
}

// Filled in by the page sections (plan Task 4).
function YearSections() {
  return null;
}
