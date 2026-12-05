// Where it went (top categories vs the same months last FY), earnings by client, when you spend, and TDS.
import { ArrowUpRight } from 'lucide-react';
import Card from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/States';
import { formatINR, formatINRCompact } from '../../lib/money';
import { clientRows, heatInsight } from '../../lib/analytics';

const PORTAL = 'https://www.incometax.gov.in/'; // same as the Overview's TDS card
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SLOTS = ['0–4', '4–8', '8–12', '12–16', '16–20', '20–24'];

function Bar({ paise, max }) {
  return (
    <span className="an-row__track" aria-hidden="true">
      <span className="an-row__fill" style={{ width: `${max ? (paise / max) * 100 : 0}%` }} />
    </span>
  );
}

export function WhereItWent({ categories }) {
  const max = categories[0]?.spentPaise ?? 0;
  return (
    <Card title={<>Where it <em>went</em></>}>
      <p className="mono an-hint">Top categories this FY · vs same months last FY</p>
      {!categories.length ? (
        <EmptyState title="No spending this year yet" />
      ) : (
        <ul className="an-rows">
          {categories.map((c) => {
            const change = c.lastYearPaise ? Math.round(((c.spentPaise - c.lastYearPaise) / c.lastYearPaise) * 100) : null;
            return (
              <li key={c.categoryId ?? 'none'} className="an-row">
                <span className="an-row__name">{c.name}</span>
                <Bar paise={c.spentPaise} max={max} />
                <span className="an-row__amt">
                  <span className="num">{formatINRCompact(c.spentPaise)}</span>
                  {change !== null && (
                    <small className={`mono ${change > 0 ? 'is-up' : ''}`}>
                      {change > 0 ? '▲' : change < 0 ? '▼' : '='} {Math.abs(change)}% vs last FY
                    </small>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function ClientEarnings({ clientEarnings, otherIncomePaise, earnedPaise }) {
  const { rows, note } = clientRows(clientEarnings, otherIncomePaise, earnedPaise);
  const max = Math.max(0, ...rows.map((r) => r.paise));
  return (
    <Card title={<>Earnings by <em>client</em></>}>
      <p className="mono an-hint">This FY, after TDS</p>
      {!rows.length ? (
        <EmptyState title="No earnings this year yet">Paid sessions add up here, client by client.</EmptyState>
      ) : (
        <ul className="an-rows">
          {rows.map((r) => (
            <li key={r.name} className="an-row">
              <span className="an-row__name">{r.name}</span>
              <Bar paise={r.paise} max={max} />
              <span className="an-row__amt">
                <span className="num">{formatINRCompact(r.paise)}</span>
                <small className="mono">{r.share}% of earnings</small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {note && <p className="an-flag">{note}</p>}
    </Card>
  );
}

export function YearHeat({ heat }) {
  const max = Math.max(0, ...heat.flat());
  const insight = heatInsight(heat);
  return (
    <Card title={<>When you <em>spend</em></>}>
      <p className="mono an-hint">This FY · darker = more</p>
      <div className="an-heat" role="img" aria-label={insight ?? 'No spending this year yet'}>
        <span />
        {SLOTS.map((s) => (
          <span key={s} className="mono an-heat__top">
            {s}
          </span>
        ))}
        {heat.map((row, d) => [
          <span key={DAYS[d]} className="mono an-heat__day">
            {DAYS[d]}
          </span>,
          ...row.map((v, s) => (
            <span
              key={`${DAYS[d]}${SLOTS[s]}`}
              className="an-heat__cell"
              style={{ '--k': `${max ? Math.round((v / max) * 85) : 0}%` }}
            />
          )),
        ])}
      </div>
      {insight && <p className="an-flag">{insight}</p>}
    </Card>
  );
}

export function YearTds({ tdsPaise }) {
  return (
    <Card title={<>TDS <em>this year</em></>} className="an-tds">
      <p className="mono an-hint">Deducted by clients · check it against Form 26AS / AIS</p>
      <div className="an-tds__row">
        <strong className="an-tds__total num">{formatINR(tdsPaise)}</strong>
        <a className="btn btn--secondary btn--sm" href={PORTAL} target="_blank" rel="noreferrer">
          Open the income-tax portal <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
    </Card>
  );
}
