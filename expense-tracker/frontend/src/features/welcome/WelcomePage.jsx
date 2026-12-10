import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ArrowRight } from 'lucide-react';
import GoogleOneTapPrompt from '../auth/GoogleOneTapPrompt';
import FoldedFeatures from './FoldedFeatures';
import SeaHero from './SeaHero';
import Tide from './Tide';
import { useReveal } from './useScrollFx';
import './welcome.css';

const NEXT = [
  ['SBI SMS auto-import', 'Bank alerts land in an inbox, sorted, waiting for one tap.', 'Next'],
  ['Statement upload', 'Drop the YONO export; duplicates are skipped on their own.', 'Next'],
  ['Payment matching', '“₹2,700 from Meera” → “mark her 2 Dec session paid?”', 'Planned'],
  ['Receipt → items', 'Photograph a bill, get every line item and price.', 'Planned'],
  ['Invoices with UPI QR', 'A PDF invoice your client can pay by scanning.', 'Later'],
];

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
                <span className="next-row__name tide__flip">{name}</span>
                <span className="next-row__text">{text}</span>
                <span className="next-row__status">{status}</span>
              </Tide>
            </Reveal>
          ))}
        </ol>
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
            Most of us can&apos;t say. That number is blurred because it&apos;s <em>yours</em>, and it&apos;s one sign-up away. No bank login needed.
          </p>
          <div className="w-cta">
            <Tide as="button" type="button" className="w-btn w-btn--ink" onClick={go('/register')}>
              <span className="tide__flip">Unblur mine</span> <ArrowRight size={18} aria-hidden="true" />
            </Tide>
            <Tide as="button" type="button" className="w-btn w-btn--ghost" onClick={go('/login')}>
              <span className="tide__flip">Peek at the demo first</span>
            </Tide>
          </div>
        </Reveal>
      </section>

      <footer className="w-foot">
        <span className="w-logo">
          KYM<i aria-hidden="true" />
        </span>
        <span>Know Your Money, {new Date().getFullYear()}</span>
      </footer>
    </div>
  );
}
