import { useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import Card from '../../components/ui/Card';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR } from '../../lib/money';
import { istWeekdayHour } from '../../lib/dates';
import { useCategories } from '../quick-add/useCategories';
import { useSpendTimes } from './useDashboard';

// PRD F22: when in the week, and when in the day, the money goes.
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SLOTS = [
  { label: '6–10A', name: 'mornings', test: (h) => h >= 6 && h < 10 },
  { label: '10–12', name: 'late mornings', test: (h) => h >= 10 && h < 12 },
  { label: '12–3P', name: 'lunchtimes', test: (h) => h >= 12 && h < 15 },
  { label: '3–6P', name: 'afternoons', test: (h) => h >= 15 && h < 18 },
  { label: '6–9P', name: 'evenings', test: (h) => h >= 18 && h < 21 },
  { label: 'NIGHT', name: 'nights', test: (h) => h >= 21 || h < 6 },
];
const LEVEL_NAMES = ['none', 'a little', 'some', 'a lot', 'the most'];

function buildGrid(rows) {
  const grid = SLOTS.map(() => Array(7).fill(0));
  for (const r of rows) {
    const { weekday, hour } = istWeekdayHour(r.date);
    const slot = SLOTS.findIndex((s) => s.test(hour));
    if (weekday >= 0 && slot >= 0) grid[slot][weekday] += r.amountPaise;
  }
  const max = Math.max(...grid.flat());
  let top = null;
  grid.forEach((row, s) =>
    row.forEach((v, d) => {
      if (v > 0 && (!top || v > top.v)) top = { s, d, v };
    }),
  );
  // Level 0 = nothing; 1–4 by share of the busiest cell.
  const level = (v) => (v === 0 ? 0 : v <= max * 0.25 ? 1 : v <= max * 0.5 ? 2 : v <= max * 0.75 ? 3 : 4);
  return { grid, level, top };
}

export default function SpendHeatCard() {
  const spend = useSpendTimes();
  const categories = useCategories();
  const [categoryId, setCategoryId] = useState('all');
  const expenseCategories = (categories.data || []).filter((c) => c.kind !== 'INCOME');

  const heat = useMemo(() => {
    const rows = (spend.data || []).filter((r) => categoryId === 'all' || r.categoryId === categoryId);
    return buildGrid(rows);
  }, [spend.data, categoryId]);

  return (
    <Card
      className="ov-heat"
      title={
        <>
          When you <em>spend</em>
        </>
      }
      icon={Clock}
      action={
        <label className="pill-select">
          <span className="visually-hidden">Category</span>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="all">All</option>
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      }
    >
      {spend.isPending ? (
        <Skeleton height={200} radius={14} />
      ) : spend.isError ? (
        <ErrorState error={spend.error} onRetry={spend.refetch} />
      ) : !heat.top ? (
        <EmptyState icon={Clock} title="No spending in the last 90 days">
          {categoryId === 'all' ? 'Your spending pattern appears here once you add expenses.' : 'Nothing in this category yet.'}
        </EmptyState>
      ) : (
        <>
          <p className="mono heat-legend" aria-hidden="true">
            Less
            {[0, 1, 2, 3, 4].map((l) => (
              <span key={l} className={`heat-cell h${l}`} />
            ))}
            More · last 90 days
          </p>
          <div className="heat" role="table" aria-label="Spending by time of day and weekday, last 90 days">
            <div role="row" className="heat__row">
              <span role="columnheader" />
              {DAYS.map((d) => (
                <span key={d} role="columnheader" className="mono heat__day" aria-label={d}>
                  {d.slice(0, 2)}
                </span>
              ))}
            </div>
            {SLOTS.map((slot, s) => (
              <div role="row" className="heat__row" key={slot.label}>
                <span role="rowheader" className="mono heat__slot">
                  {slot.label}
                </span>
                {heat.grid[s].map((v, d) => {
                  const lv = heat.level(v);
                  const text = `${DAYS[d]} ${slot.name}: ${v ? formatINR(v) : 'nothing'}`;
                  return <span key={d} role="cell" className={`heat-cell h${lv}`} title={text} aria-label={`${text} (${LEVEL_NAMES[lv]})`} />;
                })}
              </div>
            ))}
          </div>
          <p className="heat__insight">
            <em>
              {DAYS[heat.top.d]} {SLOTS[heat.top.s].name}
            </em>{' '}
            cost you most: <span className="num">{formatINR(heat.top.v)}</span> in 90 days.
          </p>
        </>
      )}
    </Card>
  );
}
