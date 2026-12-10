// The night over the welcome sea: a moon that is an old rupee coin, and a piggy bank made of stars.
// Money in flies up and lights its stars, big spends put some out, a ₹1,00,000 splurge breaks it.
import { INK, PAPER, WATER, clamp, inOut, mix, seg } from './math.js';
import { SPLURGE, splash } from './money.js';
import { PIG } from './pig.js';

const FULL = PIG.length;
const FIRST = 6; // stars lit when the page opens
const TAU = Math.PI * 2;
const CRATERS = [
  [-0.55, -0.3, 0.12],
  [-0.5, 0.36, 0.08],
  [0.48, -0.42, 0.09],
  [-0.22, 0.66, 0.06],
];

const disc = (c, x, y, r) => {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, TAU);
};
const dot = (c, x, y, r) => {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};

export function createSky(view, horizon) {
  const moon = { x: 0, y: 0, r: 0 };
  const pig = { x: 0, y: 0, s: 1, lit: FIRST, goal: FIRST, broke: -99, full: -99 };
  let stars = [];
  let sparks = [];

  // `text` is the box the headline and buttons fill: { left, right, bottom }.
  function layout(text) {
    const { W, H } = view;
    const gap = horizon() - text.bottom;
    if (gap > 100) {
      // tall screens: in the space under the buttons
      const y = horizon() - gap * 0.45;
      Object.assign(moon, { x: W * 0.74, y, r: Math.min(gap * 0.36, W * 0.15) });
      Object.assign(pig, { x: W * 0.27, y, s: Math.min(gap * 0.4, W * 0.15) });
    } else {
      // wide screens: either side of the headline
      const side = Math.max(0, text.left);
      Object.assign(moon, { x: W - side * 0.5, y: H * 0.4, r: Math.min(side * 0.3, H * 0.14) });
      Object.assign(pig, { x: side * 0.5, y: H * 0.4, s: Math.min(side * 0.32, H * 0.14) });
    }
    let seed = 7; // the same sky every time
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    stars = [];
    for (let n = 0; n < clamp((W * H) / 7000, 40, 130); n++) {
      const star = {
        x: random() * W,
        y: 64 + random() * (horizon() - 70),
        r: 0.5 + random() ** 3 * 1.3,
        phase: random() * 7,
        cross: random() > 0.88,
      };
      const onText = star.x > text.left - 16 && star.x < text.right + 16 && star.y < text.bottom + 14;
      const onPig = Math.abs(star.x - pig.x) < pig.s * 1.3 && Math.abs(star.y - pig.y) < pig.s * 1.1;
      const onMoon = Math.hypot(star.x - moon.x, star.y - moon.y) < moon.r + 12;
      if (!onText && !onPig && !onMoon) stars.push(star);
    }
  }

  // A drop has landed at screen point (x, y).
  function react({ amount, mine }, x, y) {
    const s = splash(amount);
    if (amount > 0) sparks.push({ x, y, t0: view.clock, stars: 2 + Math.round(3 * s) });
    else if (mine && s > SPLURGE) Object.assign(pig, { broke: view.clock, goal: 0, lit: 0 });
    else pig.goal = Math.max(0, pig.goal - Math.round(4 * s ** 3));
  }

  function move(dt) {
    for (const spark of sparks) {
      if (view.clock - spark.t0 <= 0.95) continue;
      spark.done = true;
      if (view.clock - pig.broke > 1.6) pig.goal = Math.min(FULL, pig.goal + spark.stars);
    }
    sparks = sparks.filter((spark) => !spark.done);
    const was = pig.lit;
    pig.lit += clamp(pig.goal - pig.lit, -dt * 8, dt * 5);
    if (was < FULL && pig.lit >= FULL) pig.full = view.clock;
  }

  const pigStar = (i) => ({ x: pig.x + PIG[i % FULL][0] * pig.s, y: pig.y + PIG[i % FULL][1] * pig.s });

  function drawPig(c, up) {
    const { s } = pig;
    const broken = view.clock - pig.broke;
    const full = view.clock - pig.full;
    const falling = broken < 1.6;
    const shown = up * seg(broken, 1.6, 2.8);
    c.save();
    if (full < 0.9) c.translate(0, -Math.abs(Math.sin(full * 7)) * s * 0.16 * (1 - full / 0.9)); // a little hop
    c.fillStyle = c.strokeStyle = PAPER;
    c.lineCap = 'round';
    for (let i = 0; i < FULL; i++) {
      const star = pigStar(i);
      if (falling) {
        c.globalAlpha = up * (1 - seg(broken, 1, 1.6));
        dot(c, star.x + PIG[i][0] * 70 * broken, star.y - 90 * broken + 520 * broken ** 2, 2.4);
        continue;
      }
      const joined = clamp(pig.lit - i);
      if (joined > 0) {
        const to = pigStar(i + 1);
        c.globalAlpha = shown * 0.6;
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(star.x, star.y);
        c.lineTo(mix(star.x, to.x, joined), mix(star.y, to.y, joined));
        c.stroke();
      }
      c.globalAlpha = shown * (joined ? 1 : 0.4);
      dot(c, star.x, star.y, joined ? 2.5 : 1.3);
    }
    if (!falling && pig.lit >= FULL) {
      // finished: an eye, a tail and a coin going in
      const at = (u, v) => [pig.x + u * s, pig.y + v * s];
      c.globalAlpha = shown * seg(full, 0, 0.5);
      c.lineWidth = 1.3;
      dot(c, ...at(-0.62, -0.06), 2);
      c.beginPath();
      c.moveTo(...at(0.9, 0.04));
      c.bezierCurveTo(...at(1.16, 0.06), ...at(1.12, -0.24), ...at(1, -0.12));
      c.bezierCurveTo(...at(0.94, -0.02), ...at(1.18, 0), ...at(1.24, -0.16));
      c.stroke();
      c.fillStyle = WATER;
      dot(c, ...at(0.28, -0.74 - 0.06 * Math.sin(view.clock * 2)), s * 0.12);
    }
    c.restore();
  }

  function drawMoon(c) {
    const { x, r } = moon;
    if (r < 12) return;
    c.save();
    c.translate(x, mix(horizon() + r * 1.3, moon.y, view.k ** 3)); // rises out of the sea
    c.rotate(-0.16);
    c.fillStyle = PAPER;
    dot(c, 0, 0, r);
    c.strokeStyle = c.fillStyle = INK;
    c.lineWidth = Math.max(0.8, r * 0.014);
    c.beginPath();
    disc(c, 0, 0, r * 0.88);
    c.stroke();
    c.beginPath(); // the coin's beaded rim
    for (let n = 0; n < 44; n++) disc(c, Math.cos((n / 44) * TAU) * r * 0.94, Math.sin((n / 44) * TAU) * r * 0.94, r * 0.013);
    c.fill();
    c.font = `500 ${r * 1.02}px "Anek Latin", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('₹', 0, r * 0.05);
    c.beginPath();
    for (const [u, v, q] of CRATERS) {
      c.moveTo((u + q) * r, v * r);
      c.ellipse(u * r, v * r, q * r, q * r * 0.8, 0, 0, 5);
    }
    c.stroke();
    // hatched shadow down one side
    c.beginPath();
    disc(c, 0, 0, r);
    c.clip();
    c.beginPath();
    c.rect(-r * 2, -r * 2, r * 4, r * 4);
    disc(c, -r * 0.34, -r * 0.2, r * 1.04);
    c.clip('evenodd');
    c.beginPath();
    for (let n = -2; n < 2; n += 0.075) {
      c.moveTo(n * r, r);
      c.lineTo((n + 1.2) * r, -r);
    }
    c.lineWidth = Math.max(0.9, r * 0.02);
    c.stroke();
    c.restore();
  }

  function draw(c) {
    const up = view.k ** 2;
    if (up < 0.02) return;
    c.fillStyle = c.strokeStyle = PAPER;
    c.lineWidth = 1;
    for (const star of stars) {
      c.globalAlpha = up * (0.5 + 0.3 * Math.sin(view.clock * 1.3 + star.phase));
      if (star.cross) {
        const l = 3 + star.r * 1.6;
        c.beginPath();
        c.moveTo(star.x - l, star.y);
        c.lineTo(star.x + l, star.y);
        c.moveTo(star.x, star.y - l);
        c.lineTo(star.x, star.y + l);
        c.stroke();
      } else dot(c, star.x, star.y, star.r);
    }
    if (pig.s > 16) drawPig(c, up);
    c.globalAlpha = 1;
    drawMoon(c);
  }

  // Money on its way from the splash to the piggy bank.
  function drawSparks(c) {
    if (pig.s <= 16) return;
    c.fillStyle = WATER;
    for (const spark of sparks) {
      const to = pigStar(Math.min(FULL - 1, Math.ceil(pig.goal)));
      for (let n = 0; n < 5; n++) {
        const t = inOut(clamp((view.clock - spark.t0 - n * 0.03) / 0.9));
        c.globalAlpha = 1 - n * 0.19;
        dot(c, mix(spark.x, to.x, t), mix(spark.y, to.y, t) - Math.sin(t * Math.PI) * 26, 3.4 - n * 0.5);
      }
    }
    c.globalAlpha = 1;
  }

  const fill = () => {
    pig.lit = pig.goal = FULL;
  };

  return { moon, layout, react, move, draw, drawSparks, fill };
}
