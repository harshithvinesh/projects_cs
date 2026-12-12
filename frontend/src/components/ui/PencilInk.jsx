// Pencil, then ink (demo: docs/design/mood-demos/six-more.html, idea 1). A session still owed is written
// in grey pencil; marking it paid runs the pen over it in ink, left to right, just before the PAID stamp.
// Effects off or reduced motion: the pencil is still there, and marking paid skips the pen.
import { useEffect } from 'react';
import './pencilInk.css';

export const INK_MS = 520; // how long the pen takes across the name

// Graphite never sits evenly on paper: a slightly rough edge. One filter for the page.
function ensureFilter() {
  if (document.getElementById('kym-graphite')) return;
  document.body.insertAdjacentHTML(
    'beforeend',
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="kym-graphite" x="-2%" y="-10%" width="104%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3"/>
      <feDisplacementMap in="SourceGraphic" scale="1.4"/></filter></svg>`,
  );
}

/** text: what is written. inked: the pen has gone over it (animates when it turns true). */
export default function PencilInk({ text, inked = false }) {
  useEffect(ensureFilter, []);
  return (
    <span className={`pencil-ink${inked ? ' is-inked' : ''}`}>
      <span className="pencil-ink__pencil">{text}</span>
      <span className="pencil-ink__ink" aria-hidden="true">
        {text}
      </span>
      <span className="pencil-ink__nib" aria-hidden="true" />
    </span>
  );
}
