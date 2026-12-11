// Month-end page turn (demo: docs/design/mood-demos/page-turn.html). Plain DOM, driven from
// features/dashboard/MonthPageTurn.jsx: last month's closed page lies on the new one, and turns over
// around its left edge, lifting and bending a little mid-turn, with light across it and its shadow on
// the page below. It follows a drag and finishes or falls back on release; a tap turns it too.
import { istDayKey } from './dates';

const ease = (x) => 1 - Math.pow(1 - x, 3);

/** 'YYYY-MM' of today in India time. */
export const monthKey = (now = new Date()) => istDayKey(now).slice(0, 7);

/** The handwritten line under last month's recap, from the share kept (null when nothing came in). */
export function closingLine(keptPct) {
  if (keptPct === null) return ['A quiet month.', 'New page.'];
  if (keptPct < 0) return ['Spent more than came in.', 'Fresh page.'];
  if (keptPct < 10) return ['Kept a little.', 'It counts.'];
  if (keptPct < 25) return ['Kept some.', 'Steady month.'];
  if (keptPct < 40) return ['Kept a good share.', 'Good month.'];
  return [`Kept ${keptPct}%.`, 'Great month.'];
}

/**
 * Wire up a leaf (with .leaf__front/.leaf__back each holding an .pt-shade) over a page holding an
 * .pt-shade. onDone runs once the page is over. Returns { turn, destroy }.
 */
export function createPageTurn({ leaf, under, onDone, animate = true }) {
  const frontShade = leaf.querySelector('.leaf__front .pt-shade');
  const backShade = leaf.querySelector('.leaf__back .pt-shade');
  const underShade = under.querySelector('.pt-shade');
  let angle = 0;
  let raf = 0;
  let done = false;
  let drag = null;

  function render(a) {
    angle = a;
    const t = a / 180;
    const lift = Math.sin(t * Math.PI);
    leaf.style.transform = `translateZ(${lift * 40}px) rotateY(${-a}deg) rotateZ(${lift * -1.6}deg) skewY(${lift * -2.2}deg)`;
    frontShade.style.opacity = Math.min(1, t * 1.9);
    backShade.style.opacity = Math.max(0, 1 - (t - 0.5) * 2);
    underShade.style.opacity = lift * 0.9 + (t < 0.5 ? t : 0) * 0.3;
    // with no room for a left page, the leaf lifts away as it lands
    const narrow = leaf.getBoundingClientRect().left < leaf.offsetWidth * 0.8;
    leaf.style.opacity = narrow && t > 0.7 ? Math.max(0, 1 - (t - 0.7) / 0.3) : 1;
  }
  function tween(to, ms, after) {
    cancelAnimationFrame(raf);
    const from = angle;
    const start = performance.now();
    const step = (now) => {
      const x = Math.min(1, (now - start) / ms);
      render(from + (to - from) * ease(x));
      if (x < 1) raf = requestAnimationFrame(step);
      else after?.();
    };
    raf = requestAnimationFrame(step);
  }
  function turn() {
    if (done) return;
    done = true;
    if (!animate) {
      leaf.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }).finished.then(onDone, onDone);
      return;
    }
    tween(180, 1250 * (1 - angle / 180) + 250, () => {
      underShade.style.opacity = 0;
      setTimeout(onDone, 500); // a beat to see the new page
    });
  }
  const down = (e) => {
    if (done || !animate) return;
    cancelAnimationFrame(raf);
    drag = { x: e.clientX, a: angle, w: leaf.offsetWidth };
    leaf.setPointerCapture(e.pointerId);
    leaf.classList.add('is-dragging');
  };
  const move = (e) => {
    if (!drag) return;
    render(Math.max(0, Math.min(170, drag.a + ((drag.x - e.clientX) / drag.w) * 150)));
  };
  const up = () => {
    if (!drag) return;
    const moved = angle - drag.a;
    drag = null;
    leaf.classList.remove('is-dragging');
    if (angle > 60 || (moved < 3 && angle < 3)) turn();
    else tween(0, 420);
  };
  const key = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      turn();
    }
  };
  leaf.addEventListener('pointerdown', down);
  leaf.addEventListener('pointermove', move);
  leaf.addEventListener('pointerup', up);
  leaf.addEventListener('pointercancel', up);
  leaf.addEventListener('keydown', key);
  render(0);
  return {
    turn,
    destroy() {
      cancelAnimationFrame(raf);
      leaf.removeEventListener('pointerdown', down);
      leaf.removeEventListener('pointermove', move);
      leaf.removeEventListener('pointerup', up);
      leaf.removeEventListener('pointercancel', up);
      leaf.removeEventListener('keydown', key);
    },
  };
}
