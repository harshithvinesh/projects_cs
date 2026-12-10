// The notebook's lines as water: one height grid, drawn as lines. `view.k` tips the page:
// 0 = a flat ruled page, 1 = laid back into a sea with a horizon.
import { INK, PAPER, WATER, clamp, mix, seg } from './math.js';

const NX = 150;
const NY = 65;
const RULE = 4; // every 4th line is a ruled line of the notebook
const soft = (x) => 190 * Math.tanh(x / 190);

// Waves die out near the edges instead of bouncing back.
const EDGE = new Float32Array(NX * NY);
for (let j = 0; j < NY; j++) {
  for (let i = 0; i < NX; i++) {
    const d = Math.min(i, NX - 1 - i, j + 3, NY - 1 - j + 3);
    EDGE[j * NX + i] = d < 8 ? 0.9 + 0.0125 * d : 1;
  }
}

export function createWater(view) {
  let now = new Float32Array(NX * NY);
  let before = new Float32Array(NX * NY);
  let next = new Float32Array(NX * NY);

  const horizon = () => view.H * (view.H < 480 ? 0.76 : view.W < 600 ? 0.68 : 0.65);
  const level = (n) => (view.flat ? 0 : soft(now[n])); // flat: the page with no water in it
  const floor = () => view.H * 1.1;
  // Keeps rings round on the flat page, whatever its shape.
  const stretch = () => mix((view.W / NX / (view.H / NY)) ** 2, 0.5, view.k);
  const swell = (u, v) =>
    view.k * (4.5 * Math.sin(u * 13 + view.clock * 0.9 + v * 5) + 3.2 * Math.sin(u * 29 - view.clock * 1.2 + v * 17));

  function step(calm) {
    const cx = 0.24;
    const cy = cx * Math.min(1, stretch());
    for (let j = 1; j < NY - 1; j++) {
      for (let n = j * NX + 1, end = n + NX - 2; n < end; n++) {
        const pull = cx * (now[n - 1] + now[n + 1] - 2 * now[n]) + cy * (now[n - NX] + now[n + NX] - 2 * now[n]);
        next[n] = (now[n] + (now[n] - before[n]) * calm + pull) * EDGE[n];
      }
    }
    [before, now, next] = [now, next, before];
  }

  // Push the water up or down round a point (u, v from 0 to 1).
  function poke(u, v, amp, size) {
    const ci = u * (NX - 1);
    const cj = v * (NY - 1);
    const s = stretch();
    const reach = Math.ceil(size * 3);
    for (let j = Math.max(1, Math.floor(cj - reach)); j <= Math.min(NY - 2, cj + reach); j++) {
      for (let i = Math.max(1, Math.floor(ci - reach)); i <= Math.min(NX - 2, ci + reach); i++) {
        const g = amp * Math.exp(-((i - ci) ** 2 + (j - cj) ** 2 / s) / (2 * size * size));
        now[j * NX + i] += g;
        before[j * NX + i] += g;
      }
    }
  }

  function height(u, v) {
    const i = clamp(Math.round(u * (NX - 1)), 0, NX - 1);
    const j = clamp(Math.round(v * (NY - 1)), 0, NY - 1);
    return level(j * NX + i) + swell(u, v);
  }

  // Grid → screen (s = how big things look at that distance), and back again for the pointer.
  function place(u, v) {
    const { W, H, k } = view;
    const z = v ** 1.8;
    return {
      x: mix(u * W, W / 2 + (u - 0.5) * W * mix(1.1, 2.1, z), k),
      y: mix(v * H, horizon() + (floor() - horizon()) * z, k),
      s: mix(1, mix(0.42, 1.3, z), k),
    };
  }
  function seaAt(x, y) {
    const z = clamp((y - horizon()) / (floor() - horizon()), 0.06, 0.8);
    return { u: clamp(0.5 + (x - view.W / 2) / (view.W * mix(1.1, 2.1, z)), 0.02, 0.98), v: z ** (1 / 1.8) };
  }

  // Moonlight on one line of the sea, broken up by the waves.
  function moonlight(c, j, a, b, moon) {
    const v = j / (NY - 1);
    const z = v ** 1.8;
    const mid = (moon.x - a.x) / (b.x - a.x) + 0.006 * Math.sin(j * 2.4 + view.clock * 1.7);
    const wide = ((moon.r * (0.45 + 0.55 * Math.abs(Math.sin(j * 1.9 + view.clock * 0.8)))) / (b.x - a.x)) * (1 - 0.45 * z);
    c.globalAlpha = seg(view.k, 0.6, 1) * (0.95 - 0.5 * z);
    c.lineWidth = 1.5 + 1.1 * z;
    c.beginPath();
    for (let n = 0; n <= 12; n++) {
      const u = mid + wide * (n / 6 - 1);
      const g = clamp(u) * (NX - 1);
      const i = Math.min(NX - 2, Math.floor(g));
      const y = a.y - (soft(mix(now[j * NX + i], now[j * NX + i + 1], g - i)) + swell(u, v)) * a.s;
      c.lineTo(mix(a.x, b.x, u), y);
    }
    c.stroke();
  }

  // Far to near: each line hides what is behind it. `night` (the dark side) adds a sky, a moon and a boat.
  function draw(c, { stir = 0, night = null }) {
    const { W, H, k } = view;
    const fg = night ? PAPER : INK;
    const bg = night ? INK : PAPER;
    c.globalAlpha = 1;
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    night?.sky(c);
    const boatRow = night ? Math.round(night.boatV * (NY - 1)) : -1;
    let margin = null;
    for (let j = 0; j < NY; j++) {
      const v = j / (NY - 1);
      const z = v ** 1.8;
      const deep = 0.2 + (night ? 0.75 : 0.5) * z;
      const alpha = j % RULE === 0 ? mix(mix(0.15, 0.6, stir), deep, k) : Math.max(deep * k, 0.34 * stir * (1 - k));
      if (alpha > 0.015) {
        const a = place(0, v);
        const b = place(1, v);
        const line = new Path2D();
        for (let i = 0; i < NX; i++) {
          const u = i / (NX - 1);
          line.lineTo(mix(a.x, b.x, u), a.y - (level(j * NX + i) + swell(u, v)) * a.s);
        }
        if (k > 0.02) {
          const skirt = new Path2D(line);
          skirt.lineTo(b.x, a.y + 150 * a.s);
          skirt.lineTo(a.x, a.y + 150 * a.s);
          c.fillStyle = bg;
          c.fill(skirt);
        }
        c.globalAlpha = alpha;
        c.strokeStyle = fg;
        c.lineWidth = mix(1, 0.8 + 0.7 * z, k);
        c.stroke(line);
        if (night && k > 0.6 && j > 1) moonlight(c, j, a, b, night.moon);
        // The notebook's blue margin line runs all the way to the horizon.
        const u = mix(0.09, 0.3, k);
        const at = place(u, v);
        const point = [at.x, at.y - height(u, v) * at.s];
        c.globalAlpha = 1;
        if (margin) {
          c.strokeStyle = WATER;
          c.lineWidth = mix(2, 0.8 + 1.8 * z, k);
          c.beginPath();
          c.moveTo(...margin);
          c.lineTo(...point);
          c.stroke();
        }
        margin = point;
      }
      if (j === boatRow) night.boat(c);
    }
  }

  const still = () => {
    now.fill(0);
    before.fill(0);
  };

  return { step, poke, height, place, seaAt, horizon, draw, still };
}
