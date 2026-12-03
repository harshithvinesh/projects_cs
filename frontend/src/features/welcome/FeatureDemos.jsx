import Count from './Count';

// Small animated previews for the "Live today" cards. They only use currentColor, so the
// tidal-wave hover can flip them from white-on-black to black-on-white. Animations start when
// the card gets `is-in` (welcome.css).

export function OverviewDemo() {
  return (
    <dl className="demo demo--overview">
      {[
        ['Earned', 30040],
        ['Spent', 17700],
        ['Saved', 12340],
      ].map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            <Count to={value} prefix="₹" />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function BarsDemo() {
  const earned = [24, 23, 32, 26, 29, 30];
  const spent = [19, 18, 20, 18, 19, 17];
  return (
    <svg className="demo demo--bars" viewBox="0 0 180 80" aria-hidden="true">
      {earned.map((e, i) => (
        <g key={i} style={{ '--i': i }}>
          <rect className="demo-bar demo-bar--track" x={12 + i * 28} y={76 - e * 2.2} width="14" height={e * 2.2} rx="7" />
          <rect className="demo-bar demo-bar--fill" x={12 + i * 28} y={76 - spent[i] * 2.2} width="14" height={spent[i] * 2.2} rx="7" />
        </g>
      ))}
      <path d="M4 76.5h172" className="demo-axis" />
    </svg>
  );
}

const HEAT = [0, 2, 1, 0, 3, 1, 4, 1, 0, 2, 1, 2, 0, 3, 2, 3, 1, 0, 4, 3, 2, 0, 1, 1, 2, 4, 1, 3];
export function HeatDemo() {
  return (
    <div className="demo demo--heat" aria-hidden="true">
      {HEAT.map((lv, i) => (
        <span key={i} className={`demo-cell l${lv}`} style={{ '--i': (i * 7) % 28 }} />
      ))}
    </div>
  );
}

export function OwedDemo() {
  return (
    <ul className="demo demo--owed" aria-hidden="true">
      <li>
        <span className="demo-av">AP</span>
        <span>
          Arjun P.<small>5 days late</small>
        </span>
        <span className="demo-pill">Remind</span>
      </li>
      <li>
        <span className="demo-av">MI</span>
        <span>
          Meena I.<small>Paid</small>
        </span>
        <svg viewBox="0 0 24 24" className="demo-tick">
          <path d="M4 12.5l5 5L20 6" pathLength="1" />
        </svg>
      </li>
    </ul>
  );
}

export function SearchDemo() {
  return (
    <div className="demo demo--search" aria-hidden="true">
      <p className="demo-input">
        <span className="demo-typed">chai</span>
      </p>
      <p className="demo-row demo-row--hit">
        Chai &amp; samosa <b>−₹349</b>
      </p>
      <p className="demo-row">
        Rent <b>−₹18,000</b>
      </p>
      <p className="demo-row demo-row--hit">
        Chai, airport <b>−₹180</b>
      </p>
    </div>
  );
}

export function HideDemo() {
  return (
    <div className="demo demo--hide" aria-hidden="true">
      <p className="demo-amount">₹12,340</p>
      <p className="demo-eye">
        <span className="demo-eye__on">Shown</span>
        <span className="demo-eye__off">Hidden</span>
      </p>
    </div>
  );
}
