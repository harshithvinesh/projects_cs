// Tint moments (F30): the bits painted in the mood's tint get a seasonal touch.
// - TintTide: two waves in the tint's ink colour roll in from the left on hover or keyboard focus
//   (the welcome page's tide the other way round), so the button turns dark and its text takes the tint.
//   Put it as the first child of an element with class "tint-tide".
// - SeasonPlus: a + that turns into the mood's glyph while the tide is in.
// - BudgetLife: a slow season detail inside the budget bar's spent liquid (never in the red part).
// - SavedScene: the season drawn faintly in ink on the Saved card on hover, after a coin drops in.
// All still with effects off or reduced motion. Styles: tintMoments.css. Demo: docs/design/mood-demos/tint-moments.html.
import { Plus } from 'lucide-react';
import { useMood } from '../../app/useMood';
import './tintMoments.css';

const WAVE = 'M0 0 H88 Q100 12.5 88 25 T 88 50 T 88 75 T 88 100 T 88 125 T 88 150 T 88 175 T 88 200 H0 Z';
const LEAF = 'M0,0 L-1,-6 L-9,-4 L-7,-8 L-12,-13 L-6,-13 L-7,-19 L-2,-15 L0,-23 L2,-15 L7,-19 L6,-13 L12,-13 L7,-8 L9,-4 L1,-6 Z';
const MOON = 'M3,-8 A8.5,8.5 0 1 0 8,4 A7,7 0 1 1 3,-8 Z';
const KEY = { RAINY: 'rainy', SUNNY: 'sunny', SPRING: 'spring', AUTUMN: 'autumn', WINTER: 'winter', NIGHT: 'night', CLASSIC: 'classic' };

/** Seeded random, so pieces sit in the same places on every render. */
function seeded(seed) {
  let s = seed;
  return (a, b) => {
    s = (s * 16807) % 2147483647;
    return a + ((s - 1) / 2147483646) * (b - a);
  };
}

function useSeason() {
  const { mood, effects } = useMood();
  return { key: KEY[mood] || 'classic', effects };
}

export function TintTide() {
  const { effects } = useSeason();
  if (!effects) return null;
  return (
    <span className="tint-tide__waves" aria-hidden="true">
      {['a', 'b'].map((k) => (
        <span key={k} className={`tint-tide__wave tint-tide__wave--${k}`}>
          <svg viewBox="0 0 100 200" preserveAspectRatio="none">
            <path d={WAVE} />
          </svg>
        </span>
      ))}
    </span>
  );
}

function Glyph({ k }) {
  if (k === 'rainy')
    return (
      <svg viewBox="-12 -12 24 24">
        <path fill="currentColor" d="M0,-9 C0,-9 -6,-1 -6,3 a6,6 0 0,0 12,0 C6,-1 0,-9 0,-9 Z" />
      </svg>
    );
  if (k === 'sunny')
    return (
      <svg viewBox="-12 -12 24 24">
        <circle r="4.5" fill="currentColor" />
        <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <path key={a} transform={`rotate(${a})`} d="M0,-7.5 V-10" />
          ))}
        </g>
      </svg>
    );
  if (k === 'spring')
    return (
      <svg viewBox="-12 -12 24 24">
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cy="-5" rx="3.4" ry="5" fill="currentColor" transform={`rotate(${a})`} />
        ))}
        <circle r="2.2" className="season-plus__eye" />
      </svg>
    );
  if (k === 'autumn')
    return (
      <svg viewBox="-13 -24 26 26">
        <path fill="currentColor" d={LEAF} />
      </svg>
    );
  if (k === 'winter')
    return (
      <svg viewBox="-12 -12 24 24">
        <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          {[0, 60, 120].map((a) => (
            <path key={a} transform={`rotate(${a})`} d="M0,-10 V10 M0,-6 l-3,-3 M0,-6 l3,-3 M0,6 l-3,3 M0,6 l3,3" />
          ))}
        </g>
      </svg>
    );
  if (k === 'night')
    return (
      <svg viewBox="-10 -10 20 20">
        <path fill="currentColor" d={MOON} />
      </svg>
    );
  return (
    <svg viewBox="-12 -12 24 24">
      <path fill="currentColor" d="M-6,-2 C-8,-9 4,-11 6,-5 C10,-3 8,4 3,5 C1,9 -6,8 -6,3 C-10,2 -9,-2 -6,-2 Z" />
    </svg>
  );
}

export function SeasonPlus({ size = 16 }) {
  const { key, effects } = useSeason();
  if (!effects) return <Plus size={size} aria-hidden="true" />;
  return (
    <span className="season-plus" style={{ width: size, height: size }} aria-hidden="true">
      <Plus size={size} className="season-plus__plus" />
      <span className="season-plus__glyph">
        <Glyph k={key} />
      </span>
    </span>
  );
}

const LeafSvg = () => (
  <svg viewBox="-13 -24 26 26" width="100%" height="100%">
    <path fill="currentColor" d={LEAF} />
  </svg>
);

export function BudgetLife() {
  const { key, effects } = useSeason();
  if (!effects) return null;
  const r = seeded(5);
  const out = [];
  if (key === 'rainy')
    for (let i = 0; i < 7; i++) {
      const left = `${r(5, 92).toFixed(1)}%`;
      const d = `-${r(0, 1.8).toFixed(2)}s`;
      out.push(<i key={`d${i}`} className="budget-life__drop" style={{ left, '--d': d }} />);
      out.push(<i key={`r${i}`} className="budget-life__ring" style={{ left, '--d': d }} />);
    }
  if (key === 'sunny') out.push(<i key="g" className="budget-life__glint" />);
  if (key === 'spring' || key === 'autumn')
    for (let i = 0; i < (key === 'spring' ? 3 : 2); i++)
      out.push(
        <i key={i} className="budget-life__float" style={{ '--t': `${r(7, 11).toFixed(1)}s`, '--d': `-${r(0, 9).toFixed(1)}s` }}>
          {key === 'spring' ? <i className="budget-life__petal" /> : <LeafSvg />}
        </i>,
      );
  if (key === 'winter')
    out.push(
      <i key="f" className="budget-life__frost">
        <svg viewBox="0 0 70 22" width="70" height="100%" preserveAspectRatio="none">
          <path d="M70,11 L48,11 M60,11 l-5,-6 M60,11 l-5,6 M52,11 l-3,-4 M52,11 l-3,4 M70,3 L58,3 M64,3 l-3,4 M70,19 L56,19 M62,19 l-3,-4" />
        </svg>
      </i>,
    );
  if (key === 'night')
    for (let i = 0; i < 9; i++)
      out.push(
        <i
          key={i}
          className="budget-life__star"
          style={{ left: `${r(4, 94).toFixed(1)}%`, top: `${r(20, 75).toFixed(1)}%`, '--t': `${r(1.2, 3).toFixed(1)}s`, '--d': `-${r(0, 3).toFixed(1)}s` }}
        />,
      );
  if (key === 'classic')
    out.push(
      <i key="w" className="budget-life__ink">
        <svg viewBox="0 0 200 6" preserveAspectRatio="none">
          <path d="M0 3 Q12.5 0 25 3 T50 3 T75 3 T100 3 T125 3 T150 3 T175 3 T200 3" />
        </svg>
      </i>,
    );
  return (
    <span className="budget-life" aria-hidden="true">
      {out}
    </span>
  );
}

export function SavedScene() {
  const { key, effects } = useSeason();
  if (!effects) return null;
  const r = seeded(9);
  const out = [];
  if (key === 'sunny')
    out.push(
      <span key="s" className="saved-scene__sun">
        <svg viewBox="-24 -24 48 48" width="100%" height="100%">
          <g className="saved-scene__rays" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} transform={`rotate(${i * 30})`} d="M0,-15 V-21" />
            ))}
          </g>
          <circle r="10.5" fill="currentColor" />
        </svg>
      </span>,
    );
  if (key === 'rainy')
    for (let i = 0; i < 22; i++)
      out.push(<i key={i} className="saved-scene__drop" style={{ left: `${r(5, 110).toFixed(1)}%`, '--d': `-${r(0, 1.3).toFixed(2)}s` }} />);
  if (key === 'winter')
    for (let i = 0; i < 26; i++)
      out.push(<i key={i} className="saved-scene__flake" style={{ left: `${r(0, 100).toFixed(1)}%`, '--d': `-${r(0, 4).toFixed(1)}s` }} />);
  if (key === 'autumn')
    for (let i = 0; i < 6; i++)
      out.push(
        <span key={i} className="saved-scene__leaf" style={{ left: `${r(10, 95).toFixed(1)}%`, '--d': `-${r(0, 3.4).toFixed(1)}s` }}>
          <LeafSvg />
        </span>,
      );
  if (key === 'spring')
    out.push(
      <span key="f" className="saved-scene__flower">
        <svg viewBox="0 0 70 110" width="100%" height="100%">
          <path d="M35,110 C33,80 38,60 35,30 M35,75 C22,70 18,60 20,52 C30,55 34,63 35,75" fill="none" stroke="currentColor" strokeWidth="2" />
          <g className="saved-scene__bloom">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="35" cy="20" rx="7" ry="11" fill="currentColor" transform={`rotate(${a} 35 30)`} />
            ))}
          </g>
        </svg>
      </span>,
    );
  if (key === 'night') {
    out.push(
      <span key="m" className="saved-scene__moon">
        <svg viewBox="-10 -10 20 20" width="100%" height="100%">
          <path fill="currentColor" d={MOON} />
        </svg>
      </span>,
    );
    for (let i = 0; i < 14; i++)
      out.push(
        <i
          key={i}
          className="saved-scene__dot"
          style={{ left: `${r(35, 96).toFixed(1)}%`, top: `${r(8, 80).toFixed(1)}%`, '--d': `${(0.2 + i * 0.05).toFixed(2)}s`, '--o': r(0.15, 0.4).toFixed(2) }}
        />,
      );
  }
  if (key === 'classic') out.push(<i key="i" className="saved-scene__ink" />);
  return (
    <span className="saved-scene" aria-hidden="true">
      {out}
    </span>
  );
}
