import { useLocation, useNavigate } from 'react-router';
import LightTunnel from './LightTunnel';
import './Welcome.css';

// Always dark (the tunnel is drawn on black), whatever theme the app is in.
export default function Welcome() {
  const navigate = useNavigate();
  const location = useLocation();
  const onGetStarted = () => navigate('/login', { state: location.state });

  return (
    <div className="welcome">
      <div className="welcome__bg" aria-hidden="true">
        <LightTunnel cableColor="#4a4945" pulseColor="#F1F0EC" cableCount={64} pulseDensity={0.6} speed={0.15} mouseInteraction clickSurge />
      </div>

      <header className="welcome__bar">
        <span className="welcome__logo">
          KYM<i aria-hidden="true" />
        </span>
        <span className="welcome__live">
          <i aria-hidden="true" />
          SBI · UPI · Cash
        </span>
      </header>

      <main className="welcome__main">
        <p className="welcome__mono">Personal finance / for consultants</p>
        <h1 className="welcome__title">
          Know your <em>money.</em>
        </h1>
        <p className="welcome__text">What came in, what went out, what&apos;s due. Imported from your SMS and statements, sorted for you.</p>
        <div className="welcome__actions">
          <button type="button" className="welcome__cta" onClick={onGetStarted}>
            Enter dashboard
          </button>
          <button type="button" className="welcome__ghost" onClick={() => navigate('/register', { state: location.state })}>
            Create an account
          </button>
        </div>
      </main>

      <footer className="welcome__foot">
        <span>Earnings · Spending · Clients</span>
        <span>Made in India · ₹</span>
      </footer>
    </div>
  );
}
