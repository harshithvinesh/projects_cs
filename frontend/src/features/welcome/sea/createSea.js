// Runs the welcome hero on two canvases: `day` (the notebook page) and `sea` (the night side, clipped to a circle).
//   1. KYM on ruled paper; its dot drops and the lines ripple under the letters
//   2. the site opens out of the dot while the page tips back into a sea
//   3. money falls in; press and hold to drop your own
//   4. scrolling tips the sea back up, the night closes into one dot, and the splashes are a chart
// With reduced motion: one still picture of the sea, then the chart.
import { createBoat } from './boat.js';
import { chartPoints, drawChart } from './chart.js';
import { INK, PAPER, WATER, clamp, inOut, mix, seg } from './math.js';
import { FALLING, OPENING, SPLURGE, heldAmount, inr, nameFor, signed, splash, story } from './money.js';
import { createSky } from './sky.js';
import { createWater } from './water.js';

// Seconds into the opening
const FALL = 0.62;
const LAND = 1;
const OPEN = 1.75;
const READY = 2.25;
const WIDE = 2.75;
const LIVE = 3.5;

const DROP_TIME = 0.5;
const NOTE_TIME = 2.3;
const SCROLL = 2.1; // screens of scrolling from sea to finished chart
const FONTS = ['600 160px "Anek Latin"', '500 16px "Anek Latin"', 'italic 28px "Instrument Serif"', '500 12px "JetBrains Mono"'];

export function createSea(els, { reduced, onLive }) {
  const { stick, day, sea, mark, dot, night, words, ledger, storyText, held, hint } = els;
  const root = document.documentElement;
  const ctx = { day: day.getContext('2d'), sea: sea.getContext('2d') };
  const letters = [...mark.querySelectorAll('span')];
  const [heldDot, heldTag] = held.children;

  const view = { W: 1, H: 1, k: reduced ? 1 : 0, clock: 0 };
  const water = createWater(view);
  const sky = createSky(view, water.horizon);
  const { boat, ...ship } = createBoat(view, water);
  const nightSide = { sky: sky.draw, moon: sky.moon, boat: ship.draw, boatV: boat.v };

  let text = { left: 0, right: 0, bottom: 0 };
  let drops = [];
  let notes = [];
  let spray = [];
  const log = [...OPENING];
  let nextDrop = 0;
  let dropped = 0;
  let holding = null;
  let trail = 0;
  let live = false;
  let landed = false;
  let running = false;
  let gone = false;
  let last = 0;
  let steps = 0;
  let raf = 0;

  /* ---------- size ---------- */
  function layout() {
    const cta = words.querySelector('.sea-cta');
    const half = Math.min(view.W / 2, parseFloat(getComputedStyle(words.querySelector('h1')).fontSize) * 3.1);
    text = { left: view.W / 2 - half, right: view.W / 2 + half, bottom: words.offsetTop + cta.offsetTop + cta.offsetHeight };
    sky.layout(text);
  }
  function fit() {
    const W = stick.clientWidth;
    const H = stick.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, W < 600 ? 2 : 1.5);
    Object.assign(view, { W, H });
    for (const [canvas, c] of [[day, ctx.day], [sea, ctx.sea]]) {
      const w = Math.round(W * dpr);
      const h = Math.round(H * dpr);
      if (canvas.width === w && canvas.height === h) continue;
      canvas.width = w;
      canvas.height = h;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    layout();
    if (reduced) still();
    else if (!running) water.draw(ctx.day, {});
  }
  const scrolled = () => clamp(window.scrollY / (view.H * SCROLL));

  /* ---------- money ---------- */
  function drop(u, v, amount, label, { mine = false, from } = {}) {
    const { x } = water.place(u, v);
    const underText = x > text.left - 20 && x < text.right + 20; // never through the headline
    drops.push({ u, v, amount, label, mine, t0: view.clock, from: from ?? (underText ? text.bottom + 16 : -30), grows: from == null, r: 3 + 15 * splash(amount) ** 1.5 });
  }
  function land(d) {
    const s = splash(d.amount);
    const at = water.place(d.u, d.v);
    const colour = d.amount > 0 ? WATER : PAPER;
    water.poke(d.u, d.v, Math.sign(d.amount) * (16 + 330 * s ** 2), 1.9 + 3.3 * s);
    log.push({ amount: d.amount, label: d.label, mine: d.mine });
    if (log.length > 40) log.splice(log.findIndex((e) => !e.mine), 1);
    notes.push({ ...at, t0: view.clock, text: `${signed(d.amount)} · ${d.label}`, colour, size: s });
    for (let n = 0; n < 4 + 34 * s ** 2; n++) {
      const angle = (Math.random() - 0.5) * 1.9;
      const speed = (90 + 520 * s * Math.random()) * at.s;
      spray.push({ x: at.x, y: at.y, floor: at.y + 8, vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed, r: (1 + 2.6 * s * Math.random()) * at.s, colour });
    }
    sky.react(d, at.x, at.y);
    const splurge = d.mine && s > SPLURGE;
    if (splurge) boat.flip = view.clock;
    if (s > 0.75) ship.say(splurge ? 'ok. still afloat' : 'still afloat', NOTE_TIME);
  }
  function moveMoney(dt, p) {
    const { clock } = view;
    if (live && p < 0.04 && clock > nextDrop && !holding) {
      const [amount, label] = FALLING[dropped++ % FALLING.length];
      const u = dropped % 2 ? mix(0.18, 0.3, Math.random()) : mix(0.3, 0.42, Math.random()); // open water, left of the boat
      drop(u, mix(0.4, 0.8, Math.random()), amount, label);
      nextDrop = clock + 1.5 + Math.random() * 0.9 + 1.6 * splash(amount) ** 3;
    }
    const landing = drops.filter((d) => clock - d.t0 >= DROP_TIME);
    drops = drops.filter((d) => clock - d.t0 < DROP_TIME);
    landing.forEach(land);
    notes = notes.filter((n) => clock - n.t0 < NOTE_TIME);
    for (const s of spray) {
      s.vy += 1150 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    spray = spray.filter((s) => s.y < s.floor || s.vy < 0);
  }
  function drawMoney(c) {
    for (const d of drops) {
      const at = water.place(d.u, d.v);
      const t = clamp((view.clock - d.t0) / DROP_TIME);
      const r = d.r * (d.grows ? Math.min(1, t * 3.5) : 1);
      c.fillStyle = d.amount > 0 ? WATER : PAPER;
      c.beginPath();
      c.ellipse(at.x, mix(d.from, at.y - water.height(d.u, d.v) * at.s, t * t), r * (1 - 0.16 * t), r * (1 + 0.3 * t), 0, 0, Math.PI * 2);
      c.fill();
    }
    for (const s of spray) {
      c.fillStyle = s.colour;
      c.beginPath();
      c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      c.fill();
    }
    sky.drawSparks(c);
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    for (const n of notes) {
      const age = view.clock - n.t0;
      const px = Math.round((view.W < 600 ? 11 : 12) + 10 * n.size ** 2);
      c.globalAlpha = clamp(Math.min(age * 6, (NOTE_TIME - age) * 2));
      c.font = `500 ${px}px "JetBrains Mono", monospace`;
      const half = c.measureText(n.text).width / 2 + 12;
      const x = clamp(n.x, half, view.W - half);
      const y = Math.max(n.y - 24 - 46 * n.size, water.horizon() + 46) - age * 10;
      c.fillStyle = INK;
      c.beginPath();
      c.rect(x - half + 3, y - px * 1.15, half * 2 - 6, px * 1.7);
      c.fill();
      c.fillStyle = n.colour;
      c.fillText(n.text, x, y);
    }
    c.globalAlpha = 1;
  }

  /* ---------- the letters float on the same wave as the lines ---------- */
  function ride() {
    if (!landed) return;
    for (const letter of letters) {
      letter.style.transform = '';
      const b = letter.getBoundingClientRect();
      const u = (b.left + b.width / 2) / view.W;
      const v = (b.top + b.height * 0.8) / view.H;
      const left = water.height(u - 0.03, v);
      const right = water.height(u + 0.03, v);
      letter.style.overflow = 'visible';
      letter.style.transform = `translateY(${-0.75 * (left + right)}px) rotate(${clamp((left - right) * 0.42, -24, 24)}deg)`;
    }
  }

  function goLive() {
    if (live) return;
    live = true;
    view.k = 1;
    nextDrop = view.clock + 0.5;
    root.classList.remove('sea-intro');
    night.classList.add('is-ready');
    mark.style.display = 'none';
    if (!boat.on && !reduced) ship.launch();
    onLive?.();
  }

  /* ---------- the circle: opens out of KYM's dot, closes into the chart's last point ---------- */
  const reach = (x, y) => Math.hypot(Math.max(x, view.W - x), Math.max(y, view.H - y)) + 4;
  function openingCircle() {
    const t = view.clock;
    const box = dot.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const rest = box.bottom - stick.getBoundingClientRect().top - box.width / 2;
    const fall = seg(t, FALL, LAND);
    const since = Math.max(0, t - LAND);
    if (!landed && t >= LAND) {
      landed = true;
      water.poke(x / view.W, rest / view.H, -95, 3.1);
    }
    return {
      x,
      y: mix(-40, rest, fall * fall),
      r: t < FALL ? 0 : mix(box.width / 2, reach(x, rest), inOut(seg(t, OPEN, WIDE))),
      squash: t < LAND ? -0.22 * fall : 0.4 * Math.cos(since * 24) * Math.exp(-since * 10),
    };
  }
  function closingCircle(points, p) {
    const { x, y } = points.at(-1);
    return { x, y, r: mix(reach(x, y), 7, inOut(seg(p, 0.1, 0.6))), squash: 0 };
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0.001, 0.04);
    last = now;
    if (live && window.scrollY > stick.parentNode.offsetHeight) return; // off screen: rest
    view.clock += dt;
    const t = view.clock;
    const p = live ? scrolled() : 0;

    view.k = live ? 1 - inOut(seg(p, 0.06, 0.56)) : inOut(seg(t, OPEN, WIDE + 0.45));
    const calm = live ? mix(0.86, 0.991, seg(view.k, 0.35, 0.95)) : 0.991;
    for (steps += dt * (t < OPEN && !live ? 210 : 115); steps >= 1; steps--) water.step(calm);

    let circle = null; // null: the night fills the screen
    let points = null;
    if (!live) {
      circle = openingCircle();
      ride();
      if (t > READY) night.classList.add('is-ready');
      if (t > WIDE && !boat.on) ship.launch();
      if (t > LIVE) goLive();
    } else if (p > 0.08) {
      points = chartPoints(view, log);
      circle = closingCircle(points, p);
      storyText.textContent = story(log);
    }
    night.style.clipPath = circle ? `ellipse(${circle.r * (1 + circle.squash)}px ${circle.r * (1 - circle.squash)}px at ${circle.x}px ${circle.y}px)` : '';
    night.inert = p > 0.4;

    ship.move(dt);
    sky.move(dt);
    moveMoney(dt, p);
    drawHeld();

    // Only draw the side(s) you can see.
    if (circle) {
      water.draw(ctx.day, { stir: live ? 0 : seg(t, LAND, LAND + 0.1) * (1 - view.k) });
      if (points) drawChart(ctx.day, view, points, seg(p, 0.6, 0.88));
    }
    if (!circle || circle.r > 32) {
      water.draw(ctx.sea, { night: nightSide });
      drawMoney(ctx.sea);
    } else {
      ctx.sea.fillStyle = INK;
      ctx.sea.fillRect(0, 0, view.W, view.H);
    }
    words.style.transform = p ? `translateY(${-p * view.H * 0.5}px)` : '';
    ledger.style.opacity = seg(p, 0.42, 0.6);
  }

  function still() {
    const page = scrolled() > 0.3;
    view.k = page ? 0 : 1;
    view.flat = page;
    night.style.clipPath = page ? 'circle(0)' : '';
    night.inert = page;
    ledger.style.opacity = page ? 1 : 0;
    if (page) {
      const points = chartPoints(view, log);
      const { x, y } = points.at(-1);
      water.draw(ctx.day, {});
      drawChart(ctx.day, view, points, 1);
      ctx.day.fillStyle = INK;
      ctx.day.beginPath();
      ctx.day.arc(x, y, 7, 0, Math.PI * 2);
      ctx.day.fill();
    } else water.draw(ctx.sea, { night: nightSide });
  }

  /* ---------- press and hold: the longer, the more expensive ---------- */
  function drawHeld() {
    held.classList.toggle('is-on', Boolean(holding));
    if (!holding) return;
    const amount = heldAmount(view.clock - holding.t0);
    const r = 3 + 15 * splash(amount) ** 1.5;
    const shake = splash(amount) > 0.97 ? Math.sin(view.clock * 70) * 2.5 : 0;
    holding.from = Math.max(96, holding.y - 46);
    held.style.transform = `translate(${holding.x + shake}px, ${holding.from}px)`;
    heldDot.style.transform = `scale(${r})`;
    heldTag.style.left = `${clamp(0, 95 - holding.x, view.W - 95 - holding.x)}px`;
    heldTag.style.bottom = `${r + 10}px`;
    heldTag.firstElementChild.textContent = inr(amount);
    heldTag.lastElementChild.textContent = nameFor(amount);
  }
  const point = (e) => {
    const b = stick.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const on = {
    pointerdown(e) {
      if (e.target.closest('a, button')) return;
      if (!live) {
        skip();
        return;
      }
      if (e.button || !e.isPrimary || window.scrollY > view.H * 0.15) return;
      holding = { ...point(e), t0: view.clock };
      stick.setPointerCapture(e.pointerId);
    },
    pointermove(e) {
      const at = point(e);
      if (holding) Object.assign(holding, at);
      else if (live && view.k > 0.95 && e.pointerType === 'mouse' && at.y > water.horizon() && view.clock - trail > 0.035) {
        trail = view.clock;
        const { u, v } = water.seaAt(at.x, at.y);
        water.poke(u, v, -5, 1.7);
      }
    },
    pointerup() {
      if (!holding) return;
      const amount = heldAmount(view.clock - holding.t0);
      const top = water.horizon();
      const { u, v } = water.seaAt(holding.x, Math.max(holding.y, top + (view.H - top) * 0.34));
      drop(u, v, -amount, nameFor(amount), { mine: true, from: holding.from ?? holding.y });
      nextDrop = Math.max(nextDrop, view.clock + 2.6);
      holding = null;
      hint.classList.add('is-used');
    },
    pointercancel() {
      holding = null; // the finger started scrolling instead
    },
    contextmenu(e) {
      if (holding) e.preventDefault(); // Android's long-press menu
    },
  };

  function skip() {
    if (live || !running) return;
    water.still();
    goLive();
  }
  const onKey = (e) => {
    if (e.key === 'Escape' || e.key === 'Tab') skip();
  };

  async function start() {
    const fonts = Promise.all(FONTS.map((font) => document.fonts.load(font))).catch(() => {});
    if (reduced) {
      sky.fill();
      water.poke(0.36, 0.6, -120, 4);
      for (let n = 0; n < 46; n++) water.step(0.991);
      ship.settle();
      storyText.textContent = story(log);
      goLive();
      fit();
      await fonts; // the pictures use the page's fonts
      if (!gone) fit();
      return;
    }
    root.classList.add('sea-intro');
    night.style.clipPath = 'circle(0)';
    window.scrollTo(0, 0);
    fit();
    await Promise.race([fonts, new Promise((done) => setTimeout(done, 900))]);
    if (gone) return;
    layout();
    mark.classList.add('is-in');
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  const restoration = window.history.scrollRestoration;
  if (reduced) window.addEventListener('scroll', still, { passive: true });
  else {
    window.history.scrollRestoration = 'manual'; // a reload plays the opening from the top
    for (const [type, handler] of Object.entries(on)) stick.addEventListener(type, handler);
    window.addEventListener('keydown', onKey);
  }
  window.addEventListener('resize', fit);
  start();

  return function destroy() {
    gone = true;
    cancelAnimationFrame(raf);
    window.history.scrollRestoration = restoration;
    window.removeEventListener('scroll', still);
    window.removeEventListener('resize', fit);
    window.removeEventListener('keydown', onKey);
    for (const [type, handler] of Object.entries(on)) stick.removeEventListener(type, handler);
    root.classList.remove('sea-intro');
    night.classList.remove('is-ready');
    night.inert = false;
    mark.classList.remove('is-in');
    mark.style.display = '';
    letters.forEach((letter) => letter.removeAttribute('style'));
  };
}
