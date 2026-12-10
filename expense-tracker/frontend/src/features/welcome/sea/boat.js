// The paper boat: rides the waves, jumps off the steep ones, flips on a splurge and rights itself.
import { INK, PAPER, WATER, clamp, inOut, isSmall, mix, seg } from './math.js';

const HOME = 0.64;

export function createBoat(view, water) {
  const boat = { on: false, u: HOME, v: 0.6, drift: 0, y: 0, vy: 0, air: false, was: 0, rate: 0, tilt: 0, rot: 0, flip: -9, words: null };

  function launch() {
    Object.assign(boat, { on: true, air: true, y: view.H * 0.95, vy: -200 });
  }
  function settle() {
    Object.assign(boat, { on: true, air: false, y: water.height(boat.u, boat.v), rot: 0.06 });
  }
  function say(text, delay) {
    boat.words = { text, t0: view.clock + delay };
  }

  function move(dt) {
    if (!boat.on) return;
    const e = 0.022;
    const level = water.height(boat.u, boat.v);
    const slope = (water.height(boat.u + e, boat.v) - water.height(boat.u - e, boat.v)) / (2 * e * view.W * 1.5);
    const rate = (level - boat.was) / dt;
    boat.was = level;
    if (boat.air) {
      boat.vy -= 1500 * dt;
      boat.y += boat.vy * dt;
      if (boat.y <= level) {
        if (boat.vy < -250) water.poke(boat.u, boat.v, Math.max(-46, boat.vy * 0.055), 2.4);
        boat.air = false;
        boat.y = level;
      }
    } else {
      if (boat.rate > 190 && rate < boat.rate * 0.55) {
        boat.air = true;
        boat.vy = Math.min(560, boat.rate * 1.1);
      }
      boat.y = level;
    }
    boat.rate = rate;
    boat.drift = (boat.drift + (-slope * 0.22 + (HOME - boat.u) * 0.12) * dt) * Math.exp(-dt * 0.9);
    boat.u = clamp(boat.u + boat.drift * dt, 0.3, 0.72);
    boat.tilt = mix(boat.tilt, clamp(-Math.atan(slope * 1.6), -0.8, 0.8), 1 - Math.exp(-dt * 9));
    const since = view.clock - boat.flip;
    boat.rot = boat.tilt + (since < 2.2 ? Math.PI * (inOut(seg(since, 0.25, 0.9)) + inOut(seg(since, 1.5, 2.1))) : 0);
  }

  function shape(c, ...points) {
    c.beginPath();
    points.forEach((p) => c.lineTo(...p));
    c.closePath();
    c.fill();
    c.stroke();
  }

  function draw(c) {
    const small = isSmall(view);
    const s = (small ? 1.05 : 1.75) * view.k;
    if (!boat.on || s < 0.05) return;
    const at = water.place(boat.u, boat.v);
    const y = at.y - boat.y * at.s;
    c.save();
    c.translate(at.x, y - 5 * s);
    c.rotate(boat.rot);
    c.scale(s, s);
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.fillStyle = PAPER;
    c.lineWidth = 1.3;
    shape(c, [-15, 0], [0, -29], [15, 0]);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(0, -29);
    c.lineTo(0, 0);
    for (let n = 0; n < 5; n++) {
      c.moveTo(2, -20 + n * 4.5);
      c.lineTo(4 + n * 2, -18 + n * 4.5);
    }
    c.stroke();
    c.lineWidth = 1.3;
    shape(c, [-37, -9], [-12, 0], [0, -3], [12, 0], [37, -9], [22, 15], [-22, 15]);
    c.save(); // its paper is ruled too
    c.clip();
    c.lineWidth = 0.9;
    c.strokeStyle = WATER;
    c.beginPath();
    for (const line of [4, 9.5]) {
      c.moveTo(-40, line);
      c.lineTo(40, line);
    }
    c.stroke();
    c.restore();
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-12, 0);
    c.lineTo(0, 15);
    c.lineTo(12, 0);
    c.stroke();
    c.restore();

    const age = boat.words ? view.clock - boat.words.t0 : -1;
    if (age <= 0 || age >= 2.4) return;
    const x = Math.min(at.x + 40 * s, view.W - (small ? 130 : 190));
    c.globalAlpha = Math.min(1, age * 5, (2.4 - age) * 3);
    c.font = `italic ${small ? 20 : 28}px "Instrument Serif", serif`;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.lineJoin = 'round';
    c.lineWidth = 12;
    c.strokeStyle = INK;
    c.fillStyle = PAPER;
    c.strokeText(boat.words.text, x, y - 34 * s);
    c.fillText(boat.words.text, x, y - 34 * s);
    c.globalAlpha = 1;
  }

  return { boat, launch, settle, say, move, draw };
}
