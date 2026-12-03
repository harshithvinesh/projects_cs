import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { BriefcaseBusiness, Plus } from 'lucide-react';
import { periodRange } from '../../lib/dates';
import OverviewTop from './OverviewTop';
import EarnedSpentCard from './EarnedSpentCard';
import SpendHeatCard from './SpendHeatCard';
import DuesCard from './DuesCard';
import TodoCard from './TodoCard';
import LatestPurchaseCard from './LatestPurchaseCard';
import RecentPurchases from './RecentPurchases';
import { useSummary } from './useDashboard';
import './dashboard.css';

const PERIODS = [
  ['month', 'This month'],
  ['last', 'Last month'],
  ['fy', 'This FY'],
];

// Overview v2 (docs/design/style-directions.html, plate 02; PRD §7).
export default function DashboardPage() {
  const { openQuickAdd } = useOutletContext();
  const [period, setPeriod] = useState('month');
  const range = periodRange(period);
  const summary = useSummary(range.params);

  return (
    <div className="overview">
      <p className="mono overview__crumb">
        Overview / <b>{range.label}</b>
      </p>
      <OverviewTop summary={summary} period={range} />

      <div className="overview__filters">
        <div className="chips" role="group" aria-label="Period for the totals">
          {PERIODS.map(([value, label]) => (
            <button key={value} type="button" className="chip-btn" aria-pressed={period === value} onClick={() => setPeriod(value)}>
              {label}
            </button>
          ))}
        </div>
        <span className="overview__spacer" />
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => openQuickAdd('CONSULTATION')} aria-label="Log a session">
          <BriefcaseBusiness size={16} aria-hidden="true" />
          <span>Log a session</span>
        </button>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => openQuickAdd('EXPENSE')} aria-label="Add expense">
          <Plus size={16} aria-hidden="true" />
          <span>Add expense</span>
        </button>
      </div>

      <div className="overview__grid">
        <EarnedSpentCard />
        <SpendHeatCard />
        <DuesCard onLogSession={() => openQuickAdd('CONSULTATION')} />
        <TodoCard />
        <LatestPurchaseCard onAdd={() => openQuickAdd('EXPENSE')} />
        <RecentPurchases onAdd={() => openQuickAdd('EXPENSE')} />
      </div>
    </div>
  );
}
