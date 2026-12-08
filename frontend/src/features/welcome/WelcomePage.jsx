import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import LogoLoader from '../../components/LogoLoader';
import GoogleOneTapPrompt from '../auth/GoogleOneTapPrompt';
import RippleField from './RippleField';
import Tide from './Tide';
import { BarsDemo, HeatDemo, HideDemo, OverviewDemo, OwedDemo, SearchDemo } from './FeatureDemos';
import { prefersReducedMotion, useReveal, useScrollProgress } from './useScrollFx';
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

// "Money isn't a mystery…" revealed word by word while one wave spreads, driven by scroll.
const STATEMENT = "Money isn't a mystery. It's a *ripple.* Every rupee in or out moves something, and now you can *watch* it move.".split(' ');

const LIVE = [
  { title: 'Overview', text: 'Earned, spent and saved for this month, last month or the whole financial year.', Demo: OverviewDemo },
  { title: 'Earned vs spent', text: 'Each month as a pill: the outline is what came in, the fill is what went out.', Demo: BarsDemo },
  { title: 'When you spend', text: 'A weekday × time-of-day map shows the habit behind the total.', Demo: HeatDemo },
  { title: 'Owed to you', text: 'Unpaid sessions, how late they are, and a reminder ready for WhatsApp.', Demo: OwedDemo },
  { title: 'Every rupee, searchable', text: 'Filter by spent, earned or transfers, or just type “chai”.', Demo: SearchDemo },
  { title: 'Hide amounts', text: 'One tap blurs every number, for when you open it on the metro.', Demo: HideDemo },
];

const NEXT = [
  ['SBI SMS auto-import', 'Bank alerts land in an inbox, sorted, waiting for one tap.', 'Next'],
  ['Statement upload', 'Drop the YONO export; duplicates are skipped on their own.', 'Next'],
  ['Bills you pay', 'Rent and recharges with due dates, marked paid with a switch.', 'Next'],
  ['TDS on every fee', 'Fee, TDS and what actually arrived, ready to check against 26AS.', 'Planned'],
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

function DropStatement() {
  const ref = useScrollProgress();
  return (
    <section className="drop" ref={ref} aria-label="The idea">
      <div className="drop__stick">
        <span className="drop__fall" aria-hidden="true" />
        <svg className="drop__rings" viewBox="-100 -100 200 200" aria-hidden="true">
          <ellipse className="drop__ring" rx="20" ry="6.4" />
          <ellipse className="drop__ring drop__ring--echo" rx="20" ry="6.4" />
        </svg>
        <p className="drop__text" style={{ '--n': STATEMENT.length }}>
          {STATEMENT.map((word, i) => {
            const serif = word.startsWith('*');
            const clean = word.replace(/\*/g, '');
            return (
              <span key={i} className="drop__word" style={{ '--i': i }}>
                {serif ? <em>{clean}</em> : clean}{' '}
              </span>
            );
          })}
        </p>
      </div>
    </section>
  );
}

function LiveCard({ title, text, Demo, index }) {
  const ref = useReveal(null, 0.25);
  return (
    <Tide as="article" className="live-card reveal" ref={ref} style={{ '--d': index }} tabIndex={0}>
      <p className="live-card__n">{String(index + 1).padStart(2, '0')}</p>
      <div className="live-card__demo">
        <Demo />
      </div>
      <h3 className="tide__flip">{title}</h3>
      <p className="live-card__text">{text}</p>
    </Tide>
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
  // The KYM intro plays on every load (click to skip); never with reduced motion.
  const [intro, setIntro] = useState(() => !prefersReducedMotion());
  const go = (path) => () => navigate(path, { state: location.state });

  return (
    <div className="welcome">
      {intro && <LogoLoader onDone={() => setIntro(false)} />}
      <GoogleOneTapPrompt enabled={!intro} />

      <header className="w-bar">
        <span className="w-logo">
          KYM<i aria-hidden="true" />
        </span>
        <span className="w-bar__spacer" />
        <Link to="/login" state={location.state} className="w-link">
          Log in
        </Link>
        <button type="button" className="w-btn w-btn--ink w-btn--sm" onClick={go('/register')}>
          Get started
        </button>
      </header>

      <section className={`w-hero ${intro ? '' : 'is-ready'}`} aria-label="Know Your Money">
        <RippleField className="w-hero__water" />
        <div className="w-hero__inner">
          <p className="w-hero__kicker">A money journal for India&apos;s consultants</p>
          <h1 className="w-hero__title">
            <span className="w-hero__line">Every rupee</span>
            <span className="w-hero__line">
              makes a <em>ripple.</em>
            </span>
          </h1>
          <p className="w-hero__sub">
            Log a session, buy a chai, pay the rent. Know Your Money turns each one into a ripple you can read: what came in, what went
            out, who still owes you, and when the money moves.
          </p>
          <div className="w-hero__cta">
            <Tide as="button" type="button" className="w-btn w-btn--ink" onClick={go('/register')}>
              <span className="tide__flip">Get started</span> <ArrowRight size={16} aria-hidden="true" />
            </Tide>
            <button type="button" className="w-btn w-btn--ghost" onClick={go('/login')}>
              Try the demo
            </button>
          </div>
        </div>
        <p className="w-hero__hint" aria-hidden="true">
          Click the water to drop a rupee
        </p>
        <a href="#idea" className="w-scroll" aria-label="Scroll down">
          <span />
        </a>
      </section>

      <div id="idea">
        <DropStatement />
      </div>

      <section className="w-sec" aria-labelledby="live-title">
        <Reveal className="w-sec__head">
          <Kicker count="06">Live today</Kicker>
          <h2 id="live-title" className="w-h2">
            What&apos;s <em>inside</em>, already.
          </h2>
        </Reveal>
        <div className="live-grid">
          {LIVE.map((f, i) => (
            <LiveCard key={f.title} {...f} index={i} />
          ))}
        </div>
      </section>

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
          <div className="w-hero__cta">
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
