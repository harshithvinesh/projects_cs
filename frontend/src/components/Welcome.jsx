import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowRight, Check } from 'lucide-react';
import ParticleField from './ParticleField';
import { SHAPES } from './particleShapes';
import './Welcome.css';

const SHAPE_NAMES = { rupee: 'Every rupee', bars: 'Earned vs spent', curve: 'Savings curve', donut: 'Where it goes' };
const SHAPE_MS = 5000;

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The 100 → 0 intro plays once per browser session, and never with reduced motion.
function shouldPlayIntro() {
  if (reducedMotion()) return false;
  try {
    return sessionStorage.getItem('kym:intro') !== 'seen';
  } catch {
    return false;
  }
}

function Intro({ onDone }) {
  const [count, setCount] = useState(100);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const DURATION = 1400;
    const start = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / DURATION);
      setCount(Math.round(100 * (1 - t * (2 - t)))); // ease-out
      if (t < 1) raf = requestAnimationFrame(tick);
      else setLeaving(true);
    });
    try {
      sessionStorage.setItem('kym:intro', 'seen');
    } catch {
      // storage blocked: it will just play again next time
    }
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      className={`intro ${leaving ? 'intro--out' : ''}`}
      onAnimationEnd={(e) => e.animationName === 'intro-out' && onDone()}
      onClick={onDone}
      role="presentation"
    >
      <p className="intro__word">
        <em>money.</em>
      </p>
      <p className="intro__count num" aria-hidden="true">
        {count}
      </p>
      <p className="w-mono intro__left">
        Personal finance
        <br />
        for consultants
      </p>
      <p className="w-mono intro__right">
        SBI · UPI · Cash
        <br />
        Made in India · ₹
      </p>
      <span className="intro__bar" style={{ transform: `scaleX(${1 - count / 100})` }} />
    </div>
  );
}

// Tiny line drawings for the "three angles" columns.
const ART = {
  bars: (
    <svg viewBox="0 0 160 70" aria-hidden="true">
      {[18, 30, 24, 44, 36, 56].map((h, i) => (
        <rect key={i} x={10 + i * 24} y={64 - h} width="12" height={h} rx="6" />
      ))}
      <path d="M4 64h152" />
    </svg>
  ),
  heat: (
    <svg viewBox="0 0 160 70" aria-hidden="true">
      {Array.from({ length: 21 }, (_, i) => (
        <rect key={i} x={10 + (i % 7) * 21} y={6 + Math.floor(i / 7) * 21} width="16" height="16" rx="4" className={[3, 9, 12, 17, 19].includes(i) ? 'is-fill' : ''} />
      ))}
    </svg>
  ),
  owed: (
    <svg viewBox="0 0 160 70" aria-hidden="true">
      <circle cx="22" cy="20" r="9" />
      <path d="M40 20h70M40 50h52" />
      <circle cx="22" cy="50" r="9" />
      <path d="M128 12l8 8 16-16" className="is-tick" />
    </svg>
  ),
};

const ANGLES = [
  { n: '01', art: 'bars', title: 'Earned vs spent', text: 'Striped for what came in, solid for what went out. By month, or by Indian financial year.' },
  { n: '02', art: 'heat', title: 'When you spend', text: 'A weekday × time-of-day heatmap shows the habits behind the totals.' },
  { n: '03', art: 'owed', title: 'Owed to you', text: 'Unpaid sessions, how late they are, and a reminder ready to paste into WhatsApp.' },
];

// Honest status: what works today, and what is on the way (docs/PRD.md).
const STEPS = [
  { n: '01', title: 'Capture', text: 'Money in and out, from wherever it happens.', items: [['Log a session', true], ['Add an expense', true], ['SBI SMS alerts', false], ['Statement upload', false], ['Receipt photo', false]] },
  { n: '02', title: 'Sort', text: 'Categories first, rules next, AI only for the rest.', items: [['Default categories', true], ['Business or personal', false], ['Your own rules', false], ['AI for the rest', false]] },
  { n: '03', title: 'Confirm', text: 'Nothing imported is saved until you say so.', items: [['Import inbox', false], ['Match payments to sessions', false], ['Skip duplicates', false]] },
  { n: '04', title: 'See', text: 'One calm screen for what came in, went out and is due.', items: [['Overview', true], ['Transactions', true], ['Clients', true], ['Hide amounts', true]] },
];

export default function Welcome() {
  const navigate = useNavigate();
  const location = useLocation();
  const [intro, setIntro] = useState(shouldPlayIntro);
  const [shape, setShape] = useState(0);
  const [auto, setAuto] = useState(() => !reducedMotion());

  useEffect(() => {
    if (!auto || intro) return undefined;
    const t = setInterval(() => setShape((s) => (s + 1) % SHAPES.length), SHAPE_MS);
    return () => clearInterval(t);
  }, [auto, intro]);

  const go = (path) => () => navigate(path, { state: location.state });

  return (
    <div className="welcome">
      {intro && <Intro onDone={() => setIntro(false)} />}

      <header className="w-bar">
        <span className="w-logo">
          KYM<i aria-hidden="true" />
        </span>
        <nav className="w-nav" aria-label="Page">
          <a href="#idea">Idea</a>
          <a href="#angles">Angles</a>
          <a href="#how">How it works</a>
        </nav>
        <span className="w-live w-mono">
          <i aria-hidden="true" />
          Live demo
        </span>
        <Link to="/login" state={location.state} className="w-btn w-btn--ghost w-btn--sm">
          Log in
        </Link>
      </header>

      <section className="w-hero" aria-label="Know Your Money">
        <ParticleField shape={shape} className="w-hero__field" />

        <div className="w-hero__meta">
          <p className="w-mono">
            <b>(Personal finance)</b>
            <br />
            For Indian consultants
          </p>
          <p className="w-mono w-hide-sm">
            <b>3 sources</b>
            <br />
            SMS · Statement · Receipt
          </p>
          <p className="w-mono w-hide-sm w-right">
            <b>Sorted for you</b>
            <br />
            You confirm every entry
          </p>
        </div>

        <h1 className="w-hero__title">
          <span className="w-line">Know</span>
          <span className="w-line w-line--serif">
            <em>your money,</em>
          </span>
          <span className="w-line w-line--right w-line--outline">every</span>
          <span className="w-line w-line--right">rupee.</span>
        </h1>

        <ul className="w-notes w-hide-sm" aria-hidden="true">
          <li>saved = earned − spent</li>
          <li>TDS · 10% under 194J</li>
          <li>FY 2026–27 · April → March</li>
        </ul>

        <div className="w-hero__foot">
          <p className="w-hero__text">
            From a UPI payment to a client&apos;s fee: every rupee is recorded, sorted into a category and shown on one calm screen. You check
            it; nothing is saved without you.
          </p>

          <div className="w-show">
            <p className="w-mono">
              {String(shape + 1).padStart(2, '0')} / {String(SHAPES.length).padStart(2, '0')} · The money show
            </p>
            <p className="w-show__name" aria-live="polite">
              <em>{SHAPE_NAMES[SHAPES[shape]]}</em>
            </p>
            <div className="w-show__segs" role="group" aria-label="Choose a shape">
              {SHAPES.map((k, i) => (
                <button
                  key={k}
                  type="button"
                  aria-label={SHAPE_NAMES[k]}
                  aria-pressed={i === shape}
                  className={i < shape ? 'is-done' : ''}
                  onClick={() => {
                    setAuto(false);
                    setShape(i);
                  }}
                >
                  {i === shape && <span key={`${shape}-${auto}`} className={auto ? 'is-running' : 'is-full'} style={{ animationDuration: `${SHAPE_MS}ms` }} />}
                </button>
              ))}
            </div>
          </div>

          <div className="w-hero__cta">
            <button type="button" className="w-btn w-btn--ink" onClick={go('/login')}>
              Enter dashboard <ArrowRight size={16} aria-hidden="true" />
            </button>
            <button type="button" className="w-btn w-btn--ghost" onClick={go('/register')}>
              Create an account
            </button>
          </div>
        </div>
      </section>

      <section className="w-sec" id="idea">
        <p className="w-kicker w-mono">(01) The idea</p>
        <p className="w-statement">
          Money isn&apos;t a mystery. It is <em>income, habits</em> and <em>timing,</em> and all of it can be seen, sorted and understood.
        </p>
      </section>

      <section className="w-sec" id="angles">
        <p className="w-kicker w-mono">(02) Angles</p>
        <h2 className="w-h2">
          Three angles on <em>every</em> rupee
        </h2>
        <p className="w-lede">A total only makes sense once you look at it from a few directions. The overview puts all three on one screen.</p>
        <div className="w-angles">
          {ANGLES.map((a) => (
            <article key={a.n} className="w-angle">
              <p className="w-mono">{a.n}</p>
              <div className="w-angle__art">{ART[a.art]}</div>
              <h3>{a.title}</h3>
              <p>{a.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="w-sec" id="how">
        <p className="w-kicker w-mono">(03) How it works</p>
        <h2 className="w-h2">
          From SMS to <em>sorted.</em>
        </h2>
        <div className="w-steps">
          {STEPS.map((s) => (
            <article key={s.n} className="w-step">
              <p className="w-step__n">
                <em>{s.n}</em>
              </p>
              <h3>{s.title}</h3>
              <p className="w-step__text">{s.text}</p>
              <ul>
                {s.items.map(([label, ready]) => (
                  <li key={label}>
                    <span>{label}</span>
                    {ready ? <Check size={14} aria-label="Available" /> : <span className="w-mono w-soon">Soon</span>}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="w-final">
        <h2 className="w-final__title">
          Start knowing your <em>money.</em>
        </h2>
        <div className="w-hero__cta">
          <button type="button" className="w-btn w-btn--ink" onClick={go('/register')}>
            Create an account <ArrowRight size={16} aria-hidden="true" />
          </button>
          <button type="button" className="w-btn w-btn--ghost" onClick={go('/login')}>
            Log in
          </button>
        </div>
      </section>

      <footer className="w-foot w-mono">
        <span>
          KYM<i aria-hidden="true" /> · Know Your Money
        </span>
        <span className="w-hide-sm">React · Express · MongoDB</span>
        <span>Made in India · ₹</span>
      </footer>
    </div>
  );
}
