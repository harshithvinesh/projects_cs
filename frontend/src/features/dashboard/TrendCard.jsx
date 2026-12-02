import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Table2, LineChart as LineIcon } from 'lucide-react';
import Card from '../../components/ui/Card';
import { ErrorState, Skeleton, EmptyState } from '../../components/ui/States';
import { formatINR, formatINRCompact } from '../../lib/money';
import { shortMonth } from '../../lib/dates';
import { useTrend } from './useDashboard';

const MONTHS = 6;

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="chart-tip">
      <p className="chart-tip__title">{shortMonth(label)}</p>
      <p>
        <i style={{ background: 'var(--chart-1)' }} /> {formatINR(row.earnedPaise)} earned
      </p>
      <p>
        <i style={{ background: 'var(--chart-2)' }} /> {row.clients} client{row.clients === 1 ? '' : 's'} ·{' '}
        {row.consultations} session{row.consultations === 1 ? '' : 's'}
      </p>
    </div>
  );
}

export default function TrendCard() {
  const trend = useTrend(MONTHS);
  const [asTable, setAsTable] = useState(false);
  const rows = trend.data || [];
  const current = rows.at(-1)?.month;
  const hasData = rows.some((r) => r.earnedPaise || r.clients);

  const toggle = (
    <button
      type="button"
      className="icon-btn icon-btn--sm"
      onClick={() => setAsTable((v) => !v)}
      aria-pressed={asTable}
      aria-label={asTable ? 'Show as chart' : 'Show as table'}
      title={asTable ? 'Show as chart' : 'Show as table'}
    >
      {asTable ? <LineIcon size={16} /> : <Table2 size={16} />}
    </button>
  );

  return (
    <Card title="Clients vs earnings" action={hasData && toggle} className="trend">
      <div className="legend" aria-hidden="true">
        <span>
          <i style={{ background: 'var(--chart-1)' }} /> Earned
        </span>
        <span>
          <i style={{ background: 'var(--chart-2)' }} /> Clients
        </span>
      </div>

      {trend.isPending ? (
        <Skeleton height={180} />
      ) : trend.isError ? (
        <ErrorState compact error={trend.error} onRetry={trend.refetch} />
      ) : !hasData ? (
        <EmptyState title="No sessions yet">Log a paid session and your earnings line starts here.</EmptyState>
      ) : asTable ? (
        <table className="mini-table">
          <caption className="visually-hidden">Clients and earnings per month</caption>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Clients</th>
              <th scope="col">Earned</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month}>
                <th scope="row">{shortMonth(r.month)}</th>
                <td className="num">{r.clients}</td>
                <td className="num">{formatINR(r.earnedPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <figure className="trend__chart">
          <figcaption className="visually-hidden">
            Earnings and clients for the last {MONTHS} months. This month: {formatINR(rows.at(-1).earnedPaise)}{' '}
            from {rows.at(-1).clients} clients.
          </figcaption>
          <ResponsiveContainer width="100%" height={190}>
            <LineChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -8 }}>
              <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.06)" />
              <XAxis
                dataKey="month"
                tickFormatter={shortMonth}
                padding={{ left: 14, right: 14 }}
                tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="money"
                tickFormatter={formatINRCompact}
                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <YAxis yAxisId="clients" orientation="right" hide allowDecimals={false} />
              <ReferenceLine
                yAxisId="money"
                x={current}
                stroke="rgba(255,255,255,0.18)"
                strokeWidth={22}
                strokeLinecap="round"
              />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.2)' }} />
              <Line
                yAxisId="money"
                type="monotone"
                dataKey="earnedPaise"
                stroke="var(--chart-1)"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5 }}
              />
              <Line
                yAxisId="clients"
                type="monotone"
                dataKey="clients"
                stroke="var(--chart-2)"
                strokeWidth={2}
                strokeDasharray="0"
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </figure>
      )}
    </Card>
  );
}
