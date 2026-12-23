import { useId, useLayoutEffect, useRef } from 'react';
import { useMood } from '../../app/useMood';
import { useStampMotion } from '../../components/ui/useStampMotion';
import { pack } from '../../lib/work';
import { backdrops } from './loanScenes';
import { BAGS, HANDLES, thingFor } from './workScenes';
import './loans.css';

const place = (p, y = p.y) => `translate(${p.x}px, ${y}px) rotate(${p.turn}deg) scale(${p.scale})`;
const LIFT = 70;
const INSIDE = 260; // down in the bag, out of sight

/** A work bag and a shopping bag, holding what you spent on. Things hop over when they change sides. */
export default function WorkArt({ items, label, onPick }) {
  const { mood } = useMood();
  const moving = useStampMotion();
  const id = useId();
  const svg = useRef(null);
  const last = useRef(null);
  const things = pack(items);

  useLayoutEffect(() => {
    const before = last.current;
    const now = new Map(things.map((p) => [p.key, p]));
    last.current = now;
    if (!before || !moving) return;
    for (const el of svg.current.querySelectorAll('[data-key]')) {
      const to = now.get(el.dataset.key);
      const was = before.get(to.key);
      const from = was ?? before.get(to.from) ?? { ...to, y: INSIDE };
      if (from.x === to.x && from.y === to.y && from.scale === to.scale) continue;
      const hops = !was && from.y !== INSIDE;
      const path = hops ? [place(from), { transform: place(from, LIFT), offset: 0.3 }, { transform: place(to, LIFT), offset: 0.7 }, place(to)] : [place(from), place(to)];
      el.animate(
        path.map((step) => (typeof step === 'string' ? { transform: step } : step)),
        { duration: hops ? 900 : 500, easing: 'cubic-bezier(.3, 0, .2, 1)' },
      );
    }
  });

  return (
    <svg ref={svg} className={`loan-art loan-art--${mood.toLowerCase()} work-art`} viewBox="0 0 620 270" role="img" aria-label={label}>
      {backdrops[mood](`${id}disc`)}
      <path d="M30 262H590" />
      {HANDLES}
      {[...things]
        .sort((a, b) => b.scale - a.scale)
        .map((p) => (
          <g key={p.key} data-key={p.key} className="work-art__thing" style={{ transform: place(p) }} onClick={() => onPick(p)}>
            <title>{p.name}</title>
            {thingFor(p.name)}
          </g>
        ))}
      {BAGS}
    </svg>
  );
}
