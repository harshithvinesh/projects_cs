// Ink-drawn clouds for the Rainy sky: puffs drawn as arcs between points along the top, a soft rounded
// underside, short creases where two puffs meet, and pen hatching under them. All in a 200-wide box
// (y = 100 is the base line); pure, so it can be checked in Node.

export const BASE = 100;
export const FRONT = [[10, 100], [14, 80], [40, 60], [78, 42], [124, 38], [160, 54], [186, 78], [190, 100]];
export const BACK = [[12, 100], [18, 74], [50, 50], [92, 30], [138, 30], [170, 54], [188, 100]];

const f = (n) => Number(n.toFixed(1));

/** Outline path: one arc per puff, then a soft rounded underside back to the start. */
export function cloudOutline(pts) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i += 1) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const r = f((Math.hypot(x1 - x0, y1 - y0) / 2) * 1.06);
    d += `A${r},${r} 0 0 1 ${x1},${y1}`;
  }
  const L = pts[0][0];
  const R = pts[pts.length - 1][0];
  return `${d}C${R - 26},${BASE + 11} ${L + 26},${BASE + 11} ${L},${BASE}Z`;
}

/** Short curved strokes going in from where two puffs meet (not at the two ends). */
export function cloudCreases(pts) {
  return pts
    .slice(2, -2)
    .map(([x, y]) => {
      const dir = x < 100 ? 1 : -1;
      return `M${x},${y}q${-3 * dir},10 ${8 * dir},18`;
    })
    .join('');
}

function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Pen hatching under the cloud: rows of short strokes that bend along the underside, denser toward
 * the bottom. `px` is the drawn width, so rows stay at least ~4.5 px apart at any size; `reach` is how
 * far up (in box units) the hatching goes. Same seed → same strokes. Clip it to the outline.
 */
export function cloudHatching(px, seed, reach) {
  const k = Math.max(px / 200, 0.6);
  const rand = rng(seed);
  const gap = Math.max(4.5, 4.5 / k);
  const top = BASE - reach;
  const sag = (x) => 8 * (1 - ((x - 100) / 92) ** 2);
  let d = '';
  for (let y = BASE + 6; y > top; y -= gap) {
    const t = (BASE + 6 - y) / (BASE + 6 - top);
    const p = 0.9 - 0.9 * t;
    const bend = 1 - t;
    for (let x = 6; x < 194; ) {
      const x2 = Math.min(x + (10 + rand() * 26) / k, 194);
      const xm = (x + x2) / 2;
      if (rand() < p) {
        d += `M${f(x)},${f(y + sag(x) * bend)}Q${f(xm)},${f(y + sag(xm) * bend + 0.4)} ${f(x2)},${f(y + sag(x2) * bend)}`;
      }
      x = x2 + (4 + rand() * 12) / k;
    }
  }
  return d;
}
