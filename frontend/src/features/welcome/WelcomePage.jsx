import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import GoogleOneTapPrompt from '../auth/GoogleOneTapPrompt';
import FoldedFeatures from './FoldedFeatures';
import SeaHero from './SeaHero';
import Tide from './Tide';
import { useReveal } from './useScrollFx';
import './welcome.css';

// Two rows of boxes that slide past in opposite directions. Every number is true of the app today.
const STAT_ROWS = [
  [
    ['10', 'categories ready on day one: Food, Rent, Travel, Bills and six more', 'Categories'],
    ['24', 'months of earned vs spent on one chart', 'Trend'],
    ['90', 'days behind the “when you spend” heatmap', 'Heatmap'],
    ['3', 'periods in one tap: this month, last month, this FY', 'Overview'],
    ['5', 'ways you paid, tracked: UPI, card, cash, net banking, other', 'Methods'],
  ],
  [
    ['∞', 'clients and sessions. No cap on how many people you consult', 'Clients'],
    ['100', 'paise to a rupee, and every one stored exactly', 'Precision'],
    ['0', 'bank passwords asked for or stored. Ever', 'Privacy'],
    ['1', 'tap to blur every amount on screen', 'Hide amounts'],
    ['2', 'themes, dark and light, remembered on your phone', 'Themes'],
  ],
];

const NEXT = [
  ['SBI SMS auto-import', 'Bank alerts land in an inbox, sorted, waiting for one tap.', 'Next'],
  ['Statement upload', 'Drop the YONO export; duplicates are skipped on their own.', 'Next'],
  ['Payment matching', '“₹2,700 from Meera” → “mark her 2 Dec session paid?”', 'Planned'],
  ['Receipt → items', 'Photograph a bill, get every line item and price.', 'Planned'],
  ['Invoices with UPI QR', 'A PDF invoice your client can pay by scanning.', 'Later'],
];

function Kicker({ children, count }) {
  return (
    <p className="kicker">
      <i aria-hidden="true" />
      {children}
      {count && <span>{count}</span>}
    </p>
  );
}

function Reveal({ as: Tag = 'div', className = '', children, ...props }) {
  const ref = useReveal(null, 0.2);
  return (
    <Tag ref={ref} className={`reveal ${className}`} {...props}>
      {children}
    </Tag>
  );
}

export default function WelcomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [intro, setIntro] = useState(true);
  const go = (path) => () => navigate(path, { state: location.state });

  return (
    <div className="welcome">
      <GoogleOneTapPrompt enabled={!intro} />
      <SeaHero onLive={() => setIntro(false)} />
      <FoldedFeatures />

      <section className="w-sec" aria-labelledby="next-title">
        <Reveal className="w-sec__head w-sec__head--split">
          <div>
            <Kicker count={String(NEXT.length).padStart(2, '0')}>On the way</Kicker>
            <h2 id="next-title" className="w-h2">
              What&apos;s <em>coming</em> next.
            </h2>
          </div>
          <p className="w-lede">Built in the open. Each one lands in the app the day it works, not before.</p>
        </Reveal>
        <ol className="next-list">
          {NEXT.map(([name, text, status], i) => (
            <Reveal as="li" key={name} style={{ '--d': i }}>
              <Tide className="next-row" tabIndex={0}>
                <span className="next-row__n">{String(i + 1).padStart(2, '0')}</span>
                <span className="next-row__name tide__flip">{name}</span>
                <span className="next-row__text">{text}</span>
                <span className={`next-row__status next-row__status--${status.toLowerCase()}`}>{status}</span>
                <ArrowUpRight size={18} className="next-row__arrow" aria-hidden="true" />
              </Tide>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="w-sec w-sec--wide" aria-labelledby="numbers-title">
        <Reveal className="w-sec__head">
          <Kicker count="10">By the numbers</Kicker>
          <h2 id="numbers-title" className="w-h2">
            Small numbers, <em>calm</em> money.
          </h2>
        </Reveal>
        <div className="stat-rows">
          {STAT_ROWS.map((row, r) => (
            <div key={r} className={`marquee ${r % 2 ? 'marquee--reverse' : ''}`}>
              <ul className="marquee__track">
                {[0, 1].map((copy) =>
                  row.map(([value, text, tag]) => (
                    // The second copy only exists so the loop is seamless; screen readers and Tab skip it.
                    <li key={`${copy}-${tag}`} className={copy ? 'marquee__dup' : ''} aria-hidden={copy ? 'true' : undefined}>
                      <Tide className="stat-box" tabIndex={copy ? -1 : 0}>
                        <span className="stat-box__tag">{tag}</span>
                        <span className="stat-box__value tide__flip">{value}</span>
                        <span className="stat-box__text">{text}</span>
                      </Tide>
                    </li>
                  )),
                )}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="w-final" aria-labelledby="final-title">
        <Reveal className="w-final__inner">
          <p className="w-final__q" id="final-title">
            Where did
            <span className="w-final__secret num" aria-label="a hidden amount">
              <span>₹</span>
              {['4', '7', '2', '8', '0'].map((d, i) => (
                <span key={i} className="w-final__digit" style={{ '--i': i }}>
                  {d}
                </span>
              ))}
            </span>
            go last month?
          </p>
          <p className="w-final__sub">
            Most of us can&apos;t say. That number is blurred because it&apos;s <em>yours</em>, and it&apos;s one sign-up away.
          </p>
          <div className="w-cta">
            <Tide as="button" type="button" className="w-btn w-btn--ink w-btn--lg" onClick={go('/register')}>
              <span className="tide__flip">Unblur mine</span> <ArrowRight size={18} aria-hidden="true" />
            </Tide>
            <button type="button" className="w-btn w-btn--ghost w-btn--lg" onClick={go('/login')}>
              Peek at the demo first
            </button>
          </div>
          <p className="w-final__fine">No bank login · Your data stays in your account · Made in India</p>
        </Reveal>
      </section>

      <footer className="w-foot">
        <span className="w-logo">
          KYM<i aria-hidden="true" />
        </span>
        <span>Know Your Money · a personal finance journal</span>
        <span>₹ · {new Date().getFullYear()}</span>
      </footer>
    </div>
  );
}
