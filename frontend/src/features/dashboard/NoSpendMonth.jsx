// The "Month" view of When you spend: this month as a calendar, with a doodle in the mood's shape on
// each day nothing was spent and a chain linking such days side by side (lib/noSpend.js). The doodles
// draw themselves in when the view first shows; they just appear with effects off or reduced motion.
import { useState } from 'react';
import { useMood } from '../../app/useMood';
import { effectsAllowed } from '../../lib/celebrate';
import { formatINR } from '../../lib/money';
import { DOODLES, noSpendMonth } from '../../lib/noSpend';
import './noSpend.css';

const WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const monthName = (y, m) => new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-IN', { month: 'long', timeZone: 'UTC' });

function label(d, month) {
  const when = `${d.day} ${month}`;
  if (d.kind === 'none') return `${when}: nothing spent`;
  if (d.kind === 'today') return `${when}, today: nothing spent so far`;
  if (d.kind === 'spent') return `${when}: ${formatINR(d.spentPaise)}`;
  if (d.kind === 'before') return `${when}: before your first expense`;
  return `${when}: still to come`;
}

export default function NoSpendMonth({ rows }) {
  const { mood } = useMood();
  const [draw] = useState(effectsAllowed);
  const m = noSpendMonth(rows);
  const month = monthName(m.year, m.month);
  const path = DOODLES[mood] || DOODLES.CLASSIC;
  let order = 0;

  return (
    <>
      <div className={`nospend${draw ? ' is-drawing' : ''}`} role="table" aria-label={`Spending each day in ${month}`}>
        <div role="row" className="nospend__week">
          {WEEK.map((w) => (
            <span key={w} role="columnheader" className="mono nospend__wd">
              {w}
            </span>
          ))}
        </div>
        <div role="row" className="nospend__grid">
          {m.days.map((d, i) => {
            const doodle = d.kind === 'none' || d.kind === 'today';
            const n = doodle ? order++ : 0;
            return (
              <span
                key={d.key}
                role="cell"
                className={`nospend__day is-${d.kind}${d.kind === 'spent' ? ` h${d.level}` : ''}${d.day === m.today ? ' is-now' : ''}`}
                style={{ ...(i === 0 && { gridColumnStart: m.firstCol + 1 }), '--n': n }}
                title={label(d, month)}
                aria-label={label(d, month)}
              >
                <span className="nospend__num" aria-hidden="true">
                  {d.day}
                </span>
                {doodle && (
                  <svg className="nospend__doodle" viewBox="-11 -11 22 22" aria-hidden="true">
                    <path d={path} pathLength="1" />
                  </svg>
                )}
                {d.chain && (
                  <svg className="nospend__chain" viewBox="0 0 20 10" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M0,5 C3,0 7,0 10,5 S17,10 20,5" pathLength="1" />
                  </svg>
                )}
              </span>
            );
          })}
        </div>
      </div>
      <p className="heat__insight">
        {m.noneCount === 0 ? (
          <>Something went out every day so far this month.</>
        ) : (
          <>
            <em>
              {m.noneCount} day{m.noneCount === 1 ? '' : 's'}
            </em>{' '}
            with nothing spent this month
            {m.streak > 1 && <>, the last {m.streak} in a row</>}.
          </>
        )}
      </p>
    </>
  );
}
