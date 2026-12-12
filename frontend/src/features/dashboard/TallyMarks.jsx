// Tally marks (demo: docs/design/mood-demos/six-more.html, idea 3): the welcome line's session count as
// hand-drawn tallies, four down and the fifth across. A session logged while the Overview is open adds
// its stroke with a pen, in the mood's tint. Up to five gates (25), then "+N". Still with effects off or
// reduced motion. Decorative: the count is already written beside it.
import { useState } from 'react';
import { effectsAllowed } from '../../lib/celebrate';

const MAX = 25;
const H = 16;
const STEP = 4.5; // between strokes in a gate
const GATE = 4 * STEP + 7; // one gate and the gap after it

// A small fixed wobble per stroke, so the marks look hand-drawn but never move between renders.
const wob = (n, k) => Math.sin(n * 12.9 + k * 7.3) * 0.7;

function stroke(n) {
  const g = Math.floor(n / 5);
  const k = n % 5;
  const x0 = 2 + g * GATE;
  if (k < 4) {
    const x = x0 + k * STEP;
    return `M${(x + wob(n, 1)).toFixed(1)},${(2 + wob(n, 2)).toFixed(1)} Q${(x + 0.6).toFixed(1)},${H / 2} ${(x + wob(n, 3)).toFixed(1)},${(H - 1 + wob(n, 4)).toFixed(1)}`;
  }
  return `M${x0 - 2.5},${(H - 4 + wob(n, 5)).toFixed(1)} Q${x0 + 6},${H / 2} ${x0 + 4 * STEP - 1},${(4 + wob(n, 6)).toFixed(1)}`;
}

/** count: sessions in the period. Give it a key per period so switching periods doesn't draw. */
export default function TallyMarks({ count }) {
  const [seen] = useState(count); // strokes beyond this were added while watching: draw them in
  const [pen] = useState(effectsAllowed);
  const shown = Math.min(count, MAX);
  if (shown <= 0) return null;
  const width = 2 + Math.ceil(shown / 5) * GATE;

  return (
    <span className="tally" aria-hidden="true">
      <svg className="tally__marks" width={width} height={H} viewBox={`0 0 ${width} ${H}`}>
        {Array.from({ length: shown }, (_, n) => (
          <path key={n} d={stroke(n)} pathLength="1" className={pen && n >= seen ? 'is-new' : undefined} />
        ))}
      </svg>
      {count > MAX && <span className="tally__more">+{count - MAX}</span>}
    </span>
  );
}
