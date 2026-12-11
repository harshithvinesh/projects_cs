// Charts drawn by pen (demo: docs/design/mood-demos/pen-charts.html). On first show a small fountain pen
// draws a chart's SVG in document order: elements marked data-pen="stroke" are inked along their outline,
// data-pen="fill" are scribbled in from the bottom up, data-pen="fade" (labels, dots) appear as the pen
// passes. Between marks the pen lifts and hops. Only with effects on and no reduced motion; otherwise the
// chart is simply there.
import { effectsAllowed } from './celebrate.js';

const NS = 'http://www.w3.org/2000/svg';
const PEN = `<path class="pen__body" d="M2,-6 L34,-58 Q38,-64 44,-60 L48,-56 Q52,-50 47,-46 L12,1 Z"/>
  <path class="pen__nib" d="M0,0 L2,-6 L12,1 Z"/><path class="pen__line" d="M28,-44 L40,-52"/>`;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function tween(ms, fn, alive) {
  return new Promise((done) => {
    const t0 = performance.now();
    const step = (now) => {
      if (!alive()) return done();
      const t = Math.min(1, (now - t0) / ms);
      fn(t);
      if (t < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
}

const marks = (svg) => [...svg.querySelectorAll('[data-pen]')];

/** Hide what the pen will draw, before the first paint. Returns false when it won't play. */
export function penPrepare(svg) {
  if (!svg || !effectsAllowed()) return false;
  for (const el of marks(svg)) {
    const kind = el.dataset.pen;
    if (kind === 'stroke') {
      const L = el.getTotalLength?.() || 0;
      el.style.strokeDasharray = `${L} ${L}`;
      el.style.strokeDashoffset = L;
    } else if (kind === 'fill') el.style.clipPath = 'inset(100% 0 0 0)';
    else el.style.opacity = 0;
  }
  return true;
}

// Put everything back as the chart draws it (also used when a draw is cut short).
function settle(el) {
  el.style.strokeDasharray = '';
  el.style.strokeDashoffset = '';
  el.style.clipPath = '';
  el.style.opacity = '';
}
export const penReset = (svg) => svg && marks(svg).forEach(settle);

/** Draw the chart. speed scales every mark (1 = Overview pace). Returns a stop function. */
export function penDraw(svg, { speed = 1 } = {}) {
  let live = true;
  const alive = () => live && svg.isConnected;
  const vb = svg.viewBox.baseVal;
  const k = vb.width / (svg.getBoundingClientRect().width || vb.width); // user units per screen px
  const pen = document.createElementNS(NS, 'g');
  pen.setAttribute('class', 'pen');
  pen.setAttribute('aria-hidden', 'true');
  pen.innerHTML = PEN;
  svg.append(pen);
  let px = vb.x + vb.width * 0.5, py = vb.y - 20 * k;
  const place = (x, y, lift = 0) => pen.setAttribute('transform', `translate(${x},${y - lift * k}) rotate(${lift * 0.4}) scale(${0.8 * k})`);
  place(px, py, 18);

  const hop = async (x, y) => {
    const fx = px, fy = py, d = Math.hypot(x - fx, y - fy) / k;
    if (d > 2) await tween((40 + Math.min(160, d * 0.6)) / speed, (t) => { const e = ease(t); place(fx + (x - fx) * e, fy + (y - fy) * e, Math.sin(Math.PI * t) * Math.min(14, d * 0.2)); }, alive);
    px = x; py = y;
  };

  (async () => {
    for (const el of marks(svg)) {
      if (!alive()) break;
      const kind = el.dataset.pen;
      if (kind === 'fade') {
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
        settle(el);
        continue;
      }
      if (kind === 'stroke') {
        const L = el.getTotalLength();
        const s = el.getPointAtLength(0);
        await hop(s.x, s.y);
        const slow = el.dataset.penSlow ? 0.45 : 1;
        await tween(Math.max(60, (L / k / (1400 * slow)) * 1000) / speed, (t) => {
          el.style.strokeDashoffset = L * (1 - t);
          const p = el.getPointAtLength(L * t);
          place(p.x, p.y);
          px = p.x; py = p.y;
        }, alive);
        settle(el);
        continue;
      }
      // fill: a quick zigzag scribble up the shape while it fills in from the bottom
      const b = el.getBBox();
      if (b.height <= 0 || b.width <= 0) { settle(el); continue; }
      await hop(b.x + b.width * 0.15, b.y + b.height);
      const zig = Math.max(2, Math.round(b.height / k / 14));
      await tween((90 + (b.height / k) * 1.6) / speed, (t) => {
        el.style.clipPath = `inset(${(1 - t) * 100}% 0 0 0)`;
        const phase = (t * zig) % 1;
        const side = Math.floor(t * zig) % 2 ? 1 - phase : phase;
        px = b.x + b.width * (0.12 + 0.76 * side);
        py = b.y + b.height * (1 - t);
        place(px, py);
      }, alive);
      settle(el);
    }
    if (alive()) await tween(260, (t) => place(px, py, t * 18), alive);
    pen.remove();
    if (!live) penReset(svg);
  })();

  return () => {
    live = false;
    pen.remove();
    penReset(svg);
  };
}
