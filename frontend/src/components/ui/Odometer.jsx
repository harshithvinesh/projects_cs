import { useLayoutEffect, useRef } from 'react';
import { effectsAllowed } from '../../lib/celebrate';
import { formatINR } from '../../lib/money';
import { createOdometer } from '../../lib/odometer';
import './odometer.css';

/**
 * An amount that rolls like an odometer when it changes (PRD F30). The first value just shows. tone:
 * 'gain' (more is good) or 'cost' (more is bad) colours the small change that rises beside it.
 * Effects off or reduced motion: the number simply changes.
 */
export default function Odometer({ paise, tone = 'gain' }) {
  const host = useRef(null);
  const tag = useRef(null);
  const odo = useRef(null);
  const last = useRef(null);
  const text = formatINR(paise).replace(/\.00$/, '');

  useLayoutEffect(() => {
    if (!odo.current) odo.current = createOdometer(host.current);
    const prev = last.current;
    last.current = paise;
    const roll = prev !== null && prev !== paise && effectsAllowed();
    odo.current(text, { roll, diff: Math.abs((paise - (prev ?? paise)) / 100), up: paise >= (prev ?? paise) });
    if (!roll || !tag.current) return;
    // the change, written small beside the number, rising away
    const change = paise - prev;
    const good = tone === 'cost' ? change < 0 : change > 0;
    tag.current.textContent = `${change > 0 ? '+' : '−'}${formatINR(Math.abs(change)).replace(/\.00$/, '')}`;
    tag.current.className = `odo-change num ${good ? 'is-good' : 'is-bad'}`;
    tag.current.animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'none', offset: 0.2 },
        { opacity: 1, offset: 0.7 },
        { opacity: 0, transform: 'translateY(-12px)' },
      ],
      { duration: 1600, easing: 'ease-out' },
    );
  }, [paise, text, tone]);

  return (
    <>
      <span ref={host} className="odo" role="text" aria-label={text} />
      <span ref={tag} className="odo-change" aria-hidden="true" />
    </>
  );
}
