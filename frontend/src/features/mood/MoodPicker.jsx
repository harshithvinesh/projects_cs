import { useRef } from 'react';
import { MOODS } from '../../lib/moods';
import './mood.css';

// A still preview of each effect: a few fixed specks, no animation.
const SPECKS = {
  rain: [8, 24, 40, 56, 72, 88],
  petals: [14, 38, 62, 84],
  leaves: [18, 46, 74],
  snow: [10, 28, 46, 64, 82],
  stars: [12, 34, 58, 80, 92],
  sun: [0],
};

function Preview({ effect }) {
  if (!effect) return <span className="mood-card__scene" aria-hidden="true" />;
  return (
    <span className={`mood-card__scene mood-fx--${effect}`} aria-hidden="true">
      {SPECKS[effect].map((left, i) => (
        <i key={left} style={{ left: `${left}%`, top: `${(i * 37) % 70 + 8}%` }} />
      ))}
    </span>
  );
}

/** Seven mood cards as one radio group. Arrow keys move and choose; Enter or Space choose. */
export default function MoodPicker({ value, onChange, disabled = false, label = 'Mood' }) {
  const refs = useRef([]);
  const current = MOODS.findIndex((m) => m.id === value);
  const focusable = current === -1 ? 0 : current;

  function onKeyDown(e, index) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      const next = (index + step + MOODS.length) % MOODS.length;
      refs.current[next]?.focus();
      if (!disabled) onChange(MOODS[next].id);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!disabled) onChange(MOODS[index].id);
    }
  }

  return (
    <div className="mood-picker" role="radiogroup" aria-label={label} aria-disabled={disabled || undefined}>
      {MOODS.map((m, i) => (
        <div
          key={m.id}
          ref={(el) => (refs.current[i] = el)}
          role="radio"
          aria-checked={m.id === value}
          tabIndex={i === focusable ? 0 : -1}
          className={`mood-card${m.tintDark ? '' : ' mood-card--classic'}`}
          style={m.tintDark ? { '--card-tint-dark': m.tintDark, '--card-tint-light': m.tintLight } : undefined}
          onClick={() => !disabled && onChange(m.id)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          <Preview effect={m.effect} />
          <span className="mood-card__name">{m.name}</span>
          <span className="mood-card__line">“{m.line}”</span>
        </div>
      ))}
    </div>
  );
}
