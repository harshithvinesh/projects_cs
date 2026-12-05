// Autumn's Analytics page, "Your year" (spec: docs/superpowers/specs/2026-12-06-autumn-analytics-design.md):
// the Indian financial year (April–March) as a pressed-leaf notebook with exact charts under it.
import { useState } from 'react';
import { useMood } from '../../app/useMood';
import { ErrorState, Skeleton } from '../../components/ui/States';
import { fyLabel } from '../../lib/dates';
import { useYear } from '../dashboard/useDashboard';
import MonthPanel from './MonthPanel';
import PressedLeaves from './PressedLeaves';
import YearBars from './YearBars';
import { ClientEarnings, WhereItWent, YearHeat, YearTds } from './YearLists';
import YearStats from './YearStats';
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
        <YearSections key={data.fy} data={data} past={past} />
      )}
    </div>
  );
}

function YearSections({ data, past }) {
  const { effects } = useMood();
  const currentIndex = past ? 12 : data.monthsIn - 1;
  const [selected, setSelected] = useState(past ? 11 : currentIndex);
  const nothingYet = data.months.every((m) => !m.earnedPaise && !m.spentPaise);
  return (
    <div className={`an-sections ${effects ? '' : 'an-still'}`}>
      <section className="card an-hero" aria-label="Pressed leaves">
        <div>
          <h2 className="card__title">
            Pressed <em>leaves</em>
          </h2>
          <p className="mono an-hint">% of earnings kept, each month · tap a leaf</p>
          <PressedLeaves
            months={data.months}
            currentIndex={currentIndex}
            selected={selected}
            onSelect={setSelected}
            fyText={fyLabel(data.fy).toUpperCase()}
          />
          {nothingYet ? (
            <p className="an-flag">
              {past ? 'Nothing was recorded in this year.' : 'Your first leaf appears at the end of this month.'}
            </p>
          ) : (
            <p className="mono an-legend">
              <span>
                <i className="an-legend__fill" />
                coloured in up to the share kept (full at 40%)
              </span>
              <span>
                <i className="an-legend__dry" />
                dry and cracked: spent more than earned
              </span>
            </p>
          )}
        </div>
        <MonthPanel month={data.months[selected]} index={selected} isCurrent={selected === currentIndex} />
      </section>
      <YearStats data={data} />
      <div className="an-grid">
        <YearBars months={data.months} currentIndex={currentIndex} />
        <WhereItWent categories={data.categories} />
        <ClientEarnings clientEarnings={data.clientEarnings} otherIncomePaise={data.otherIncomePaise} earnedPaise={data.totals.earnedPaise} />
        <YearHeat heat={data.heat} />
      </div>
      <YearTds tdsPaise={data.tdsPaise} />
    </div>
  );
}
