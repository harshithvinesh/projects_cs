// The PAID stamp (demo: docs/design/mood-demos/paid-stamp.html). Marking a bill or a session paid brings a
// small wooden stamp down on the row; it leaves a rough print in the mood's tint with the date. Paid rows
// keep the print. Each print sits at its own slight angle, fixed per record. Effects off or reduced
// motion: the print just appears.
import { useEffect, useRef, useState } from 'react';
import { useStampMotion } from './useStampMotion';
import './paidStamp.css';

const DROP_MS = 900; // the whole stamp: down, press, up
const PRESS_MS = 495; // when it touches the paper

// A stable small number from an id, so a print doesn't move between renders.
function seeded(id, salt) {
  let h = 2166136261;
  for (const ch of `${id}:${salt}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

// Rubber stamps never print evenly: rough edges and patches with less ink. One filter for the page.
function ensureFilter() {
  if (document.getElementById('kym-stamp-ink')) return;
  document.body.insertAdjacentHTML(
    'beforeend',
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="kym-stamp-ink" x="-10%" y="-20%" width="120%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="grain"/>
      <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.3" result="rough"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="9" result="patch"/>
      <feColorMatrix in="patch" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.2 2.55" result="holes"/>
      <feComposite in="rough" in2="holes" operator="in"/></filter></svg>`,
  );
}

const dateLabel = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' }).toUpperCase();

/**
 * Place inside a row with position: relative. id: the record's id (fixes the angle). date: when it was
 * paid (ISO). animate: play the stamp coming down (only right after the owner marks it paid).
 */
export default function PaidStamp({ id, date, animate = false }) {
  const printRef = useRef(null);
  const toolRef = useRef(null);
  const motion = useStampMotion();
  const [stampedAt] = useState(() => new Date().toISOString()); // until the server says when it was paid
  const rot = -11 + seeded(id, 'r') * 6;
  const dx = -8 + seeded(id, 'x') * 16;
  const dy = -4 + seeded(id, 'y') * 8;
  const place = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rot}deg)`;

  useEffect(ensureFilter, []);
  useEffect(() => {
    const print = printRef.current, tool = toolRef.current;
    if (!animate || !motion || !print || !tool) return undefined;
    const base = `translate(${dx}px, ${dy}px) rotate(${rot}deg)`;
    const down = tool.animate(
      [
        { transform: `${base} translateY(-70px) scale(1.08)`, opacity: 0, offset: 0 },
        { transform: `${base} translateY(-30px) scale(1.04)`, opacity: 1, offset: 0.35, easing: 'cubic-bezier(.6,0,.9,.4)' },
        { transform: `${base} translateY(4px) scale(1, .94)`, opacity: 1, offset: 0.55 },
        { transform: `${base} translateY(4px) scale(1, .94)`, opacity: 1, offset: 0.68, easing: 'cubic-bezier(.2,.8,.2,1)' },
        { transform: `${base} translateY(-80px) scale(1.06)`, opacity: 0, offset: 1 },
      ],
      { duration: DROP_MS, fill: 'forwards' },
    );
    const land = print.animate(
      [
        { opacity: 0, transform: `${place} scale(1.06)`, offset: 0 },
        { opacity: 0, transform: `${place} scale(1.06)`, offset: PRESS_MS / (PRESS_MS + 220) },
        { opacity: 1, transform: `${place} scale(1)`, offset: 1 },
      ],
      { duration: PRESS_MS + 220, easing: 'ease-out', fill: 'backwards' },
    );
    // The card takes the knock as ink meets paper.
    const card = print.closest('.card');
    const knock = card?.animate([{ transform: 'none' }, { transform: 'translateY(2px)' }, { transform: 'none' }], { duration: 170, delay: PRESS_MS, easing: 'ease-out' });
    return () => [down, land, knock].forEach((a) => a?.cancel());
    // Plays once, when the stamp first shows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const specks = Array.from({ length: 6 }, (_, i) => {
    const a = seeded(id, `a${i}`) * Math.PI * 2, d = 52 + seeded(id, `d${i}`) * 20, s = 1.5 + seeded(id, `s${i}`) * 1.9;
    return <i key={i} style={{ width: s, height: s, transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d * 0.45}px)` }} />;
  });

  return (
    <>
      <span ref={printRef} className="paid-stamp" style={{ transform: place }} aria-hidden="true">
        <svg viewBox="0 0 150 66">
          <g filter="url(#kym-stamp-ink)">
            <rect x="3" y="3" width="144" height="60" rx="7" strokeWidth="3.6" />
            <rect x="9" y="9" width="132" height="48" rx="4" strokeWidth="1.4" />
            <text x="75" y="40" textAnchor="middle">PAID</text>
            <text className="paid-stamp__date" x="75" y="52" textAnchor="middle">
              {dateLabel(date ?? stampedAt)}
            </text>
          </g>
        </svg>
        <span className="paid-stamp__specks">{specks}</span>
      </span>
      {animate && motion && (
        <span ref={toolRef} className="paid-stamp__tool" aria-hidden="true">
          <svg viewBox="0 0 120 120">
            <g stroke="var(--text)" strokeWidth="1.6" strokeLinejoin="round">
              <ellipse cx="60" cy="22" rx="17" ry="15" fill="var(--stamp-wood)" />
              <path d="M51 34h18l3 34H48Z" fill="var(--stamp-wood-2)" />
              <path d="M47 46h26M48 56h24" strokeWidth="1" opacity=".5" />
              <rect x="18" y="66" width="84" height="14" rx="3" fill="var(--stamp-wood)" />
              <rect x="22" y="80" width="76" height="9" rx="2" fill="var(--faint)" />
              <path d="M24 89h72" stroke="var(--tint)" strokeWidth="3" />
            </g>
          </svg>
        </span>
      )}
    </>
  );
}
