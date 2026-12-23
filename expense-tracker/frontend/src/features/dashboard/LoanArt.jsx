import { useId, useLayoutEffect, useRef } from 'react';
import { useMood } from '../../app/useMood';
import { useStampMotion } from '../../components/ui/useStampMotion';
import { backdrops, GROUND, THINGS } from './loanScenes';
import './loans.css';

/** The thing you're buying: dashed while it's the loan's, inked from the ground up as you pay it off. */
export default function LoanArt({ kind, share, preview = share, label }) {
  const { mood } = useMood();
  const moving = useStampMotion();
  const id = useId();
  const mine = useRef(null);
  const { top, art } = THINGS[kind];
  const at = (part) => GROUND + 3 - (GROUND + 4 - top) * Math.min(1, part);
  const y = at(share);
  const last = useRef(y);

  useLayoutEffect(() => {
    const from = last.current;
    last.current = y;
    if (from === y || !moving) return;
    mine.current.animate([{ transform: `translateY(${from - y}px)` }, { transform: 'none' }], {
      duration: 900,
      easing: 'cubic-bezier(.3, 0, .1, 1)',
    });
  }, [y, moving]);

  return (
    <svg className={`loan-art loan-art--${mood.toLowerCase()}`} viewBox="0 0 620 270" role="img" aria-label={label}>
      <clipPath id={`${id}mine`}>
        <rect ref={mine} x="0" y={y} width="620" height={272 - y} />
      </clipPath>
      {backdrops[mood](`${id}disc`)}
      <path d={`M40 ${GROUND}H580`} />
      <g className="la-shape">{art}</g>
      <g className="la-sketch">{art}</g>
      <g clipPath={`url(#${id}mine)`}>{art}</g>
      {preview > share && <path className="la-save" d={`M100 ${at(preview)}h420`} />}
    </svg>
  );
}
