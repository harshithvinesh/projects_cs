import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowRight } from 'lucide-react';
import Tide from './Tide';
import { createSea } from './sea/createSea';
import { prefersReducedMotion } from './useScrollFx';
import './sea.css';

// The top of the welcome page: the opening, the sea you can drop rupees into, and the chart it settles into.
// React only lays out the pieces; sea/createSea.js moves them. `onLive` runs once the opening is over.
export default function SeaHero({ onLive }) {
  const navigate = useNavigate();
  const location = useLocation();
  const stick = useRef(null);
  const done = useRef(onLive);
  useEffect(() => {
    done.current = onLive;
  });

  useEffect(() => {
    const els = { stick: stick.current };
    for (const el of stick.current.querySelectorAll('[data-sea]')) els[el.dataset.sea] = el;
    return createSea(els, { reduced: prefersReducedMotion(), onLive: () => done.current?.() });
  }, []);

  const go = (path) => () => navigate(path, { state: location.state });

  return (
    <div className="sea">
      <div className="sea-stick" ref={stick}>
        <canvas data-sea="day" aria-hidden="true" />
        <div className="sea-mark" data-sea="mark" aria-hidden="true">
          <div>
            {['K', 'Y', 'M'].map((letter) => (
              <span key={letter}>
                <b>{letter}</b>
              </span>
            ))}
            <i data-sea="dot" />
          </div>
        </div>

        <section className="sea-night" data-sea="night" aria-label="Know Your Money">
          <canvas data-sea="sea" aria-hidden="true" />
          <header className="w-bar sea-bar">
            <span className="w-logo">
              KYM
              <i aria-hidden="true" />
            </span>
            <span className="w-bar__spacer" />
            <Link to="/login" state={location.state} className="w-link">
              Log in
            </Link>
            <Tide as="button" type="button" className="w-btn w-btn--ink w-btn--sm" onClick={go('/register')}>
              <span className="tide__flip">Get started</span>
            </Tide>
          </header>
          <div className="sea-words" data-sea="words">
            <h1>
              <span className="sea-line">
                <span>Every rupee </span>
              </span>
              <span className="sea-line">
                <span>
                  makes a <em>ripple.</em>
                </span>
              </span>
            </h1>
            <p className="sea-sub sea-fade">Chai barely shows. Rent rocks the boat. See all of it, and stay afloat.</p>
            <div className="sea-cta sea-fade">
              <Tide as="button" type="button" className="w-btn w-btn--ink" onClick={go('/register')}>
                <span className="tide__flip">Get started</span> <ArrowRight size={16} aria-hidden="true" />
              </Tide>
              <Tide as="button" type="button" className="w-btn w-btn--ghost" onClick={go('/login')}>
                <span className="tide__flip">Try the demo</span>
              </Tide>
            </div>
          </div>
          <p className="sea-hint" data-sea="hint" aria-hidden="true">
            Press and hold to drop a rupee
          </p>
          <div className="sea-held" data-sea="held" aria-hidden="true">
            <i />
            <p>
              <b />
              <span />
            </p>
          </div>
        </section>

        <section className="sea-ledger" data-sea="ledger" aria-labelledby="ledger-title">
          <h2 id="ledger-title">
            Every ripple, <em>written down.</em>
          </h2>
          <p data-sea="storyText" />
        </section>
      </div>
    </div>
  );
}
