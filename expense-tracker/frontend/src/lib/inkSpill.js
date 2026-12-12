// Ink-spill hide amounts (F25). Hiding spills an ink blot over every ₹ figure on screen, blot by
// blot, and the blur (index.css) soaks in under it; showing wipes the ink off with one cloth stroke.
// The blur stays the real cover: the ink is only the moment. Demo: six-ideas.html, idea 2.
import { effectsAllowed } from './celebrate.js';

const NS = 'http://www.w3.org/2000/svg';
const MAX = 40;
const STAGGER = 60;
const rand = (a, b) => a + Math.random() * (b - a);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let running = false; // a second tap mid-spill just switches

/** A wobbly closed blob round (cx, cy), smoothed through the midpoints of 14 jittered points. */
export function blobPath(cx, cy, rx, ry, random = Math.random) {
  const n = 14;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 0.78 + random() * 0.34;
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
  });
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2].map((v) => v.toFixed(1)).join(',');
  let d = `M${mid(pts[0], pts[1])}`;
  for (let i = 1; i <= n; i++) {
    const p = pts[i % n];
    d += ` Q${p[0].toFixed(1)},${p[1].toFixed(1)} ${mid(p, pts[(i + 1) % n])}`;
  }
  return `${d}Z`;
}

/** Outermost amounts that are on screen, top to bottom, at most MAX. */
function amountsOnScreen() {
  const h = window.innerHeight;
  const w = window.innerWidth;
  const out = [];
  for (const el of document.querySelectorAll('.num, .money')) {
    if (el.parentElement?.closest('.num, .money')) continue;
    // The text's own box, so a wide block gets a blot its size, kept inside the element's box
    // (the odometer stacks hidden digits above and below its figure).
    const range = document.createRange();
    range.selectNodeContents(el);
    const t = range.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const left = Math.max(t.left, b.left);
    const top = Math.max(t.top, b.top);
    const r = { left, top, right: Math.min(t.right, b.right), bottom: Math.min(t.bottom, b.bottom) };
    r.width = r.right - left;
    r.height = r.bottom - top;
    if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > h || r.right < 0 || r.left > w) continue;
    out.push(r);
    if (out.length >= MAX) break;
  }
  return out;
}

function layerWithBlots(rects) {
  const layer = document.createElement('div');
  layer.className = 'ink-layer';
  layer.setAttribute('aria-hidden', 'true');
  const svgs = rects.map((r) => {
    const padX = Math.min(16, r.width * 0.25);
    const padY = Math.min(12, r.height * 0.4);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'ink-blot');
    svg.setAttribute('viewBox', '0 0 100 40');
    svg.setAttribute('preserveAspectRatio', 'none');
    Object.assign(svg.style, { left: `${r.left - padX}px`, top: `${r.top - padY}px`, width: `${r.width + padX * 2}px`, height: `${r.height + padY * 2}px` });
    svg.innerHTML =
      `<path d="${blobPath(50, 20, 50, 19)}" style="transform-origin:${rand(30, 70).toFixed(0)}% 50%" />` +
      `<circle cx="${rand(4, 14).toFixed(1)}" cy="${rand(32, 40).toFixed(1)}" r="${rand(1.6, 3).toFixed(1)}" />` +
      `<circle cx="${rand(86, 98).toFixed(1)}" cy="${rand(0, 6).toFixed(1)}" r="${rand(1.2, 2.4).toFixed(1)}" />`;
    layer.append(svg);
    return svg;
  });
  document.body.append(layer);
  return { layer, svgs };
}

/** Hide: the blur goes on at once (nothing waits uncovered), blots spill over the figures, then the ink fades into it. */
export async function spillInk(apply) {
  const rects = effectsAllowed() && !running ? amountsOnScreen() : [];
  if (!rects.length) return apply();
  running = true;
  const { layer, svgs } = layerWithBlots(rects);
  apply();
  svgs.forEach((svg, i) => {
    const [blot, ...bits] = svg.children;
    blot.animate([{ transform: 'scale(.05)' }, { transform: 'scale(1.08)', offset: 0.7 }, { transform: 'scale(1)' }], {
      duration: 520,
      delay: i * STAGGER,
      easing: 'cubic-bezier(.3,.7,.3,1)',
      fill: 'backwards',
    });
    bits.forEach((b, j) =>
      b.animate([{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * STAGGER + 380 + j * 70, fill: 'backwards', easing: 'ease-out' }),
    );
  });
  await wait(svgs.length * STAGGER + 700);
  await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 250, easing: 'ease-in', fill: 'forwards' }).finished;
  layer.remove();
  running = false;
}

/** Show: the ink is back over the blurred amounts, and one cloth stroke wipes it off left to right. */
export async function wipeInk(apply) {
  const rects = effectsAllowed() && !running ? amountsOnScreen() : [];
  if (!rects.length) return apply();
  running = true;
  const { layer, svgs } = layerWithBlots(rects);
  layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'backwards' });
  await wait(160);
  apply();
  const left = Math.min(...rects.map((r) => r.left));
  const span = Math.max(1, Math.max(...rects.map((r) => r.right)) - left);
  await Promise.all(
    svgs.map((svg, i) =>
      svg.animate(
        [
          { clipPath: 'inset(-20% -20% -20% -20%)', transform: 'none' },
          { clipPath: 'inset(-20% -20% -20% 110%)', transform: 'skewX(-12deg) translateX(6px)' },
        ],
        { duration: 420, delay: ((rects[i].left - left) / span) * 260 + (i % 4) * 30, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' },
      ).finished,
    ),
  );
  layer.remove();
  running = false;
}
