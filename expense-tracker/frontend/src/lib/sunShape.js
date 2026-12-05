// The summer sun's hand-cut disc, its rays and the moon's lit part (shared by the Sunny sky and the
// Rainy sky's ink sun). Drawn in a -160..160 box; built once.

export const R = 100; // disc radius in SVG units
export const RAY_IN = 112; // rays start a small gap outside the disc
const RAYS = 11;

// A slightly uneven, hand-cut edge; fixed shape, built once.
export const DISC = (() => {
  const pts = [];
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    const r = R + 2.6 * Math.sin(3 * a + 1) + 1.6 * Math.sin(7 * a + 2) + 0.8 * Math.sin(13 * a);
    pts.push(`${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
})();

// Long rays alternate with short dashes; lengths, widths and timing vary a little, like the reference.
export const RAY_SET = Array.from({ length: RAYS * 2 }, (_, i) => {
  const long = i % 2 === 0;
  const wobble = Math.sin(i * 2.3 + 0.7);
  return {
    angle: (i * 360) / (RAYS * 2),
    len: long ? 40 + 5 * wobble : 17 + 3 * wobble,
    width: long ? 13 + 2 * Math.sin(i * 1.7) : 10,
    delay: (-0.12 * ((i * 7) % 5)).toFixed(2),
  };
});

/** Lit part of a moon of radius r at phase p (0 new, 0.5 full); waxing lit on the right. */
export function moonLitPath(p, r) {
  const rx = Math.abs(Math.cos(2 * Math.PI * p)) * r;
  const waxing = p < 0.5;
  const crescent = waxing ? p < 0.25 : p > 0.75;
  const outer = waxing ? 1 : 0;
  const inner = waxing ? (crescent ? 0 : 1) : crescent ? 1 : 0;
  return `M0,${-r}A${r},${r} 0 0 ${outer} 0,${r}A${rx.toFixed(1)},${r} 0 0 ${inner} 0,${-r}Z`;
}
