// The Analytics page, "Your year" (spec: docs/superpowers/specs/2026-12-06-autumn-analytics-design.md):
// the Indian financial year (April–March) with exact charts under a hero that follows the mood: pressed
// leaves on Autumn, another season's hobby on the rest (HobbyBook.jsx, demo analytics-hobbies.html).
import { useState } from 'react';
import { useMood } from '../../app/useMood';
import { useRoles } from '../../app/useRoles';
import { ErrorState, Skeleton } from '../../components/ui/States';
import { fyLabel } from '../../lib/dates';
import { useYear } from '../dashboard/useDashboard';
import MonthPanel from './MonthPanel';
import HobbyBook from './HobbyBook';
import { HOBBIES } from './hobbyArt';
import PressedLeaves from './PressedLeaves';
import YearBars from './YearBars';
import { ClientEarnings, WhereItWent, YearHeat, YearTds } from './YearLists';
import YearStats from './YearStats';
import './analytics.css';

export default function AnalyticsPage() {
  const { clients } = useRoles();
  const [past, setPast] = useState(false); // false = this FY, true = last FY
  const current = useYear();
  const thisFy = current.data?.fy;
  const year = useYear(past && thisFy ? thisFy - 1 : undefined);
  const data = past ? (year.data?.fy === thisFy - 1 ? year.data : null) : current.data;
  const query = past ? year : current;

  return (
    <div className="analytics">
      <div className="an-title">
        <div>
          <h1 className="an-title__h">
            Your <em>year,</em> {past ? 'looking back' : 'so far'}
          </h1>
          {data ? (
            <p className="an-title__sub">
              {fyLabel(data.fy)} · {data.monthsIn} {data.monthsIn === 1 ? 'month' : 'months'} in
              {clients &&
                ` · ${data.clients} ${data.clients === 1 ? 'client' : 'clients'} · ${data.consultations} ${data.consultations === 1 ? 'session' : 'sessions'}`}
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
  const { effects, mood } = useMood();
  const { clients } = useRoles();
  const hobby = HOBBIES[mood];
  const currentIndex = past ? 12 : data.monthsIn - 1;
  const [selected, setSelected] = useState(past ? 11 : currentIndex);
  const nothingYet = data.months.every((m) => !m.earnedPaise && !m.spentPaise);
  return (
    <div className={`an-sections ${effects ? '' : 'an-still'}`}>
      <section className="card an-hero" aria-label={hobby ? hobby.title.join(' ') : 'Pressed leaves'}>
        <div>
          <h2 className="card__title">
            {hobby ? hobby.title[0] : 'Pressed'} <em>{hobby ? hobby.title[1] : 'leaves'}</em>
          </h2>
          <p className="mono an-hint">{hobby ? hobby.hint : '% of earnings kept, each month · tap a leaf'}</p>
          {hobby ? (
            <HobbyBook
              mood={mood}
              months={data.months}
              currentIndex={currentIndex}
              selected={selected}
              onSelect={setSelected}
              fyText={fyLabel(data.fy).toUpperCase()}
            />
          ) : (
            <PressedLeaves
              months={data.months}
              currentIndex={currentIndex}
              selected={selected}
              onSelect={setSelected}
              fyText={fyLabel(data.fy).toUpperCase()}
            />
          )}
          {nothingYet ? (
            <p className="an-flag">
              {past ? 'Nothing was recorded in this year.' : hobby ? hobby.empty : 'Your first leaf appears at the end of this month.'}
            </p>
          ) : (
            <p className="mono an-legend">
              <span>
                <i className="an-legend__fill" />
                {hobby ? hobby.legend[0] : 'coloured in up to the share kept (full at 40%)'}
              </span>
              <span>
                <i className="an-legend__dry" />
                {hobby ? hobby.legend[1] : 'dry and cracked: spent more than earned'}
              </span>
            </p>
          )}
        </div>
        <MonthPanel month={data.months[selected]} index={selected} isCurrent={selected === currentIndex} mood={mood} />
      </section>
      <YearStats data={data} />
      <div className="an-grid">
        <YearBars months={data.months} currentIndex={currentIndex} />
        <WhereItWent categories={data.categories} />
        {clients && (
          <ClientEarnings clientEarnings={data.clientEarnings} otherIncomePaise={data.otherIncomePaise} earnedPaise={data.totals.earnedPaise} />
        )}
        <YearHeat heat={data.heat} />
      </div>
      {clients && <YearTds tdsPaise={data.tdsPaise} />}
    </div>
  );
}
