import { useLocation, useNavigate } from 'react-router';
import { BigBuysArt, BudgetArt, ClientsArt, FoldDefs, MoodsArt, PaperBoat, TakeHomeArt, YearArt } from './foldArt';
import Tide from './Tide';
import { useUnfold } from './useUnfold';
import './folds.css';

// Only what the app does today.
const FEATURES = [
  ['Clients', 'who paid, who hasn’t', 'Log a session with its fee and TDS. Anything unpaid shows how late it is, with a reminder ready to paste into WhatsApp.', ClientsArt],
  ['Budget', 'rent already counted', 'One number for the month. Bills that are still due come off before you feel rich.', BudgetArt],
  ['Take-home', 'what you keep after tax', 'Say what you want to keep each month. See what to bill for it, and about how many sessions that is. An estimate, not tax advice.', TakeHomeArt],
  ['Big buys', 'saved up, not swiped', 'Give it a price and a month. It tells you what to set aside, and your budget already knows about it.', BigBuysArt],
  ['Your year', 'April to March', 'Each month becomes a pressed leaf, filled in by how much you kept. Or a paper boat, or a star: your mood decides.', YearArt],
  ['Moods', 'seven of them', 'Pick the one that’s you. The colours, the sky and the little moments follow, all the way through the app.', MoodsArt],
];

function Page({ text, Art }) {
  return (
    <div className="fold__page">
      <p>{text}</p>
      <svg viewBox="0 0 520 252" aria-hidden="true">
        <Art />
      </svg>
    </div>
  );
}

export default function FoldedFeatures() {
  const navigate = useNavigate();
  const location = useLocation();
  const ref = useUnfold();
  return (
    <section className="folds" ref={ref} aria-labelledby="folds-title">
      <FoldDefs />
      <h2 id="folds-title" className="folds__title">
        Open it up. <em>It’s all in here.</em>
      </h2>
      <ul className="folds__list">
        {FEATURES.map(([title, note, text, Art]) => (
          <li key={title} className="fold">
            <header>
              <h3>{title}</h3>
              <p>{note}</p>
            </header>
            {/* The page is drawn twice, one half each, so it can bend along the crease. */}
            <div className="fold__paper">
              <div className="fold__half fold__half--top">
                <Page text={text} Art={Art} />
              </div>
              <div className="fold__half fold__half--bottom" aria-hidden="true">
                <Page text={text} Art={Art} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="folds__end">
        <svg className="fold-bob" viewBox="-40 -32 80 50" aria-hidden="true">
          <PaperBoat />
        </svg>
        <h2>
          Now set yours <em>afloat.</em>
        </h2>
        <Tide as="button" type="button" className="w-btn" onClick={() => navigate('/register', { state: location.state })}>
          <span className="tide__flip">Get started</span>
        </Tide>
      </div>
    </section>
  );
}
