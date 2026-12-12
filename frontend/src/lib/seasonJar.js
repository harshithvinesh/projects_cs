// A jar per mood on Saving for (F35, F30). It fills with the season as set-asides are ticked:
// ink coins (Classic), rain water (Rainy), sea glass (Sunny), seeds and a sprout (Spring),
// leaves (Autumn), snow (Winter) or fireflies (Night owl). Bought tips it and pours it out.
// Demo: docs/design/mood-demos/seasonal-jar.html. Transform and opacity only.

const NS = 'http://www.w3.org/2000/svg';
const FULL = 60; // pieces in a full jar
const FLIES = 24; // fireflies in a full jar
const INSIDE = 'M36 56 H134 Q146 60 146 78 V180 Q146 196 128 196 H42 Q24 196 24 180 V78 Q24 60 36 56 Z';
const GLASS = 'M50 40 H120 V52 Q146 56 146 78 V180 Q146 196 128 196 H42 Q24 196 24 180 V78 Q24 56 50 52 Z';
const LEAF = 'M0,-8 C6,-6 7,2 0,8 C-7,2 -6,-6 0,-8 Z';

const rand = (a, b) => a + Math.random() * (b - a);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const at = (x, y, t = 0) => `translate(${x}px,${y}px) rotate(${t}deg)`;
const levelY = (frac) => 196 - 128 * frac;
const count = (frac, full) => Math.round(Math.max(0, Math.min(1, frac)) * full);

function el(tag, attrs = {}, html = '') {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (html) e.innerHTML = html;
  return e;
}

/** Where piece i rests: four to a row, rows offset like bricks. */
export function slot(i) {
  const row = Math.floor(i / 4);
  const col = i % 4;
  return { x: 44 + col * 26 + (row % 2 ? 13 : 0) + ((i * 37) % 5) - 2, y: 186 - row * 7.5 };
}
const tiltOf = (i, wide) => (wide ? 90 + ((i * 67) % 120) - 60 + (i % 2 ? 180 : 0) : ((i * 53) % 23) - 11);

function seaGlass(i) {
  const g = el('g', { class: 'jar-seaglass' });
  const r = 7 + (i % 3);
  const pts = Array.from({ length: 6 }, (_, j) => {
    const a = (j / 6) * Math.PI * 2 + i;
    const rr = r * (0.75 + ((i * 7 + j * 3) % 5) / 10);
    return `${(Math.cos(a) * rr * 1.25).toFixed(1)},${(Math.sin(a) * rr * 0.75).toFixed(1)}`;
  });
  g.append(el('path', { class: `jar-glass-${'abc'[i % 3]}`, d: `M${pts.join(' L')} Z` }));
  return g;
}

/** What each mood puts in. kind: pile (pieces stack), level (water or snow rises), fly (fireflies). */
const KINDS = {
  CLASSIC: { kind: 'pile', fall: 'bounce', piece: () => el('g', { class: 'jar-coin' }, '<ellipse rx="12" ry="4.4" /><path class="jar-ink" d="M-6,-.4 H6" />') },
  RAINY: { kind: 'level' },
  SUNNY: { kind: 'pile', fall: 'tumble', piece: seaGlass },
  SPRING: { kind: 'pile', fall: 'bounce', sprout: true, piece: () => el('g', { class: 'jar-seed' }, '<ellipse rx="5" ry="3" /><path class="jar-ink" d="M-2,-.6 Q0,-1.6 2,-.6" />') },
  AUTUMN: { kind: 'pile', fall: 'flutter', piece: () => el('g', {}, `<path class="jar-tint" d="${LEAF}" /><path class="jar-ink" d="M0,-7 V9 M0,-2 L3,-4 M0,2 L-3,0" />`) },
  WINTER: { kind: 'level' },
  NIGHT: { kind: 'fly' },
};
export const jarKind = (mood) => KINDS[mood] ?? KINDS.CLASSIC;

const flake = () => el('path', { class: 'jar-flake', d: 'M0,-4 V4 M-3.5,-2 L3.5,2 M-3.5,2 L3.5,-2' });
const drop = () => el('path', { class: 'jar-tint', d: 'M0,-5 C2.5,-1 3,1 3,2.2 A3,3 0 0 1 -3,2.2 C-3,1 -2.5,-1 0,-5 Z' });
const spot = () => ({ x: rand(40, 130), y: rand(80, 182) });

function firefly() {
  const g = el(
    'g',
    { class: 'jar-fly' },
    '<ellipse class="jar-wing" cx="-2.4" cy="-2.6" rx="2.6" ry="1.4" transform="rotate(-30 -2.4 -2.6)" /><ellipse class="jar-wing" cx="2.4" cy="-2.6" rx="2.6" ry="1.4" transform="rotate(30 2.4 -2.6)" /><ellipse class="jar-body" cy="-1" rx="1.2" ry="2.4" /><circle class="jar-tail" cy="3" r="3.2" />',
  );
  g.querySelector('.jar-tail').style.animationDelay = `${rand(0, 2.4).toFixed(2)}s`;
  return g;
}

/**
 * Draw a jar into an empty <svg> and return its controls. Every change waits for the one before.
 * @param {SVGSVGElement} svg
 * @param {{ mood: string, id: string }} opts  id makes the clip path unique on the page
 */
export function createJar(svg, { mood, id }) {
  const m = jarKind(mood);
  const clip = `jar-in-${id}`;
  svg.setAttribute('viewBox', '0 0 170 210');
  svg.innerHTML = `<defs><clipPath id="${clip}"><path d="${INSIDE}" /></clipPath></defs>
    <g class="jar-g"><g class="jar-level" clip-path="url(#${clip})"></g><g class="jar-pieces" clip-path="url(#${clip})"></g><g class="jar-free"></g>
    <path class="jar-glass" d="${GLASS}" /><g class="jar-lid"><rect x="46" y="30" width="78" height="12" rx="4" /></g>
    <path class="jar-shine" d="M38 88 V160 M44 168 V176" /></g>`;
  const jarG = svg.querySelector('.jar-g');
  const lid = svg.querySelector('.jar-lid');
  const level = svg.querySelector('.jar-level');
  const pieces = svg.querySelector('.jar-pieces');
  const free = svg.querySelector('.jar-free');
  let frac = 0;
  let alive = true;
  let chain = Promise.resolve();
  const queue = (job) => (chain = chain.then(() => (alive ? job() : null)).catch(() => null));

  function drawLevel(f) {
    level.replaceChildren();
    if (f <= 0) return;
    const y = levelY(f);
    if (mood === 'RAINY') {
      const top = `M20 ${y} Q45 ${y - 3} 70 ${y} T120 ${y} T170 ${y}`;
      level.append(el('path', { class: 'jar-water', d: `${top} V200 H20 Z` }), el('path', { class: 'jar-water-top', d: top }));
    } else {
      level.append(el('path', { class: 'jar-snow', d: `M20 ${y + 6} Q40 ${y - 4} 62 ${y + 1} Q86 ${y + 7} 104 ${y - 2} Q126 ${y - 9} 150 ${y + 3} V200 H20 Z` }));
    }
  }

  function drawSprout(animate) {
    free.querySelector('.jar-sprout')?.remove();
    const n = count(frac, FULL);
    if (n < 2) return;
    const top = slot(n - 1).y - 4;
    const h = Math.min(14 + frac * 80, top - 66);
    const x = 85;
    const y2 = top - h;
    const g = el('g', { class: 'jar-sprout' });
    g.append(el('path', { class: 'jar-stem', d: `M${x} ${top} Q${x - 6} ${top - h / 2} ${x} ${y2}` }));
    g.append(el('path', { class: 'jar-tint', d: `M${x - 1} ${top - h * 0.35} q-12 -2 -15 -10 q10 -1 15 10 Z` }));
    if (frac >= 0.5) g.append(el('path', { class: 'jar-tint', d: `M${x - 2} ${top - h * 0.62} q12 -3 15 -11 q-11 0 -15 11 Z` }));
    if (frac >= 1) {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const cx = x + Math.cos(a) * 6;
        const cy = y2 + Math.sin(a) * 6;
        g.append(el('ellipse', { class: 'jar-petal', cx, cy, rx: 5, ry: 3.4, transform: `rotate(${(a * 180) / Math.PI} ${cx} ${cy})` }));
      }
      g.append(el('circle', { class: 'jar-heart', cx: x, cy: y2, r: 3.4 }));
    } else {
      g.append(el('ellipse', { class: 'jar-tint', cx: x, cy: y2 - 2, rx: 3, ry: 4.5 }));
    }
    free.append(g);
    if (animate) g.animate([{ opacity: 0.4, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  function wander(f, animate) {
    if (!animate) return;
    const a = spot();
    const b = spot();
    const c = spot();
    f._w = f.animate([{ transform: at(a.x, a.y) }, { transform: at(b.x, b.y, 12) }, { transform: at(c.x, c.y, -10) }, { transform: at(a.x, a.y) }], {
      duration: rand(5000, 8000),
      iterations: Infinity,
      easing: 'ease-in-out',
    });
  }

  function placePiece(i) {
    const p = m.piece(i);
    const q = slot(i);
    const t = tiltOf(i, m.fall === 'flutter');
    p.style.transform = at(q.x, q.y, t);
    Object.assign(p.dataset, { x: q.x, y: q.y, t });
    pieces.append(p);
    return p;
  }

  function draw(f, animate) {
    frac = f;
    [jarG, lid, level].forEach((n) => n.getAnimations().forEach((a) => a.cancel()));
    pieces.replaceChildren();
    free.replaceChildren();
    pieces.setAttribute('clip-path', `url(#${clip})`);
    level.replaceChildren();
    if (m.kind === 'pile') for (let i = 0; i < count(f, FULL); i++) placePiece(i);
    if (m.kind === 'level') drawLevel(f);
    if (m.kind === 'fly') {
      for (let i = 0; i < count(f, FLIES); i++) {
        const fly = firefly();
        const p = spot();
        fly.style.transform = at(p.x, p.y);
        free.append(fly);
        wander(fly, animate);
      }
    }
    if (m.sprout) drawSprout(false);
  }

  const liftLid = () =>
    lid.animate(
      [{ transform: 'none' }, { transform: 'translateY(-14px) rotate(-14deg)', offset: 0.3 }, { transform: 'translateY(-14px) rotate(-14deg)', offset: 0.75 }, { transform: 'none' }],
      { duration: 1500, easing: 'ease-in-out' },
    );

  async function fill(to) {
    const before = frac;
    frac = to;
    const jobs = [];
    liftLid();
    if (m.kind === 'pile') {
      const from = count(before, FULL);
      for (let i = from; i < count(to, FULL); i++) {
        const p = placePiece(i);
        const X = +p.dataset.x;
        const Y = +p.dataset.y;
        const T = +p.dataset.t;
        let frames;
        if (m.fall === 'flutter') frames = [{ transform: at(85, 0, -30) }, { transform: at(X + 14, Y * 0.35, 25) }, { transform: at(X - 12, Y * 0.6, -20) }, { transform: at(X + 6, Y * 0.85, 15) }, { transform: at(X, Y, T) }];
        else if (m.fall === 'tumble') frames = [{ transform: at(85, 10) }, { transform: at(X, Y, T + 220), offset: 0.7, easing: 'cubic-bezier(.3,1.5,.6,1)' }, { transform: at(X, Y - 4, T + 200), offset: 0.85 }, { transform: at(X, Y, T) }];
        else frames = [{ transform: at(85, 10) }, { transform: at(X, Y, T), offset: 0.65, easing: 'ease-out' }, { transform: at(X, Y - 6, T), offset: 0.82, easing: 'ease-in' }, { transform: at(X, Y, T) }];
        p.style.opacity = 0;
        const delay = 200 + (i - from) * 150;
        jobs.push(
          wait(delay).then(() => {
            p.style.opacity = '';
            return p.animate(frames, { duration: m.fall === 'flutter' ? 1300 : 700, easing: m.fall === 'flutter' ? 'ease-in-out' : 'cubic-bezier(.5,0,1,1)' }).finished;
          }),
        );
      }
    } else if (m.kind === 'level') {
      const steps = Math.max(1, count(to - before, FULL));
      for (let k = 0; k < steps; k++) {
        const f = before + ((k + 1) / steps) * (to - before);
        const y = levelY(f);
        const x = rand(55, 115);
        const d = mood === 'RAINY' ? drop() : flake();
        jobs.push(
          wait(200 + k * 150).then(async () => {
            free.append(d);
            const frames = mood === 'RAINY' ? [{ transform: at(x, 20) }, { transform: at(x, y - 2) }] : [{ transform: at(x, 20) }, { transform: at(x + 10, (20 + y) / 2, 90) }, { transform: at(x - 4, y - 3, 180) }];
            await d.animate(frames, { duration: mood === 'RAINY' ? 420 : 1300, easing: mood === 'RAINY' ? 'cubic-bezier(.5,0,1,1)' : 'ease-in-out', fill: 'forwards' }).finished;
            d.remove();
            if (frac < f) return;
            drawLevel(f);
            if (mood === 'RAINY') {
              const r = el('ellipse', { class: 'jar-water-top', cx: x, cy: y, rx: 2, ry: 0.8 });
              r.style.transformBox = 'fill-box';
              r.style.transformOrigin = 'center';
              level.append(r);
              r.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(6)', opacity: 0 }], { duration: 600, easing: 'ease-out', fill: 'forwards' });
            }
          }),
        );
      }
    } else {
      for (let i = count(before, FLIES); i < count(to, FLIES); i++) {
        const fly = firefly();
        const p = spot();
        fly.style.transform = at(p.x, p.y);
        fly.style.opacity = 0;
        free.append(fly);
        jobs.push(
          wait(400 + (i % 6) * 150).then(async () => {
            fly.style.opacity = '';
            await fly.animate([{ transform: at(rand(70, 100), -30) }, { transform: at(rand(60, 110), 30, 20) }, { transform: at(p.x, p.y) }], { duration: 900, easing: 'ease-in-out' }).finished;
            wander(fly, true);
          }),
        );
      }
    }
    await Promise.all(jobs);
    if (m.sprout) drawSprout(true);
  }

  async function pour() {
    if (m.kind === 'fly') {
      await lid.animate([{ transform: 'none' }, { transform: 'translate(-30px,-24px) rotate(-40deg)' }], { duration: 400, easing: 'ease-out', fill: 'forwards' }).finished;
      await Promise.all(
        [...free.children].map((f, i) => {
          const tr = getComputedStyle(f).transform;
          f._w?.cancel();
          f.style.transform = tr;
          return f.animate(
            [{ transform: tr }, { transform: `translate(${rand(40, 130)}px, ${rand(-60, -20)}px)`, offset: 0.5 }, { transform: `translate(${rand(-40, 210)}px, ${rand(-220, -160)}px)`, opacity: 0 }],
            { duration: rand(1200, 1800), delay: i * 60, easing: 'ease-in', fill: 'forwards' },
          ).finished;
        }),
      );
      draw(0, false);
      await lid.animate([{ transform: 'translate(-30px,-24px) rotate(-40deg)' }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.3,.7,.3,1)' }).finished;
      return;
    }
    await jarG.animate([{ transform: 'none' }, { transform: 'rotate(6deg)', offset: 0.25 }, { transform: 'rotate(-40deg)' }], { duration: 600, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).finished;
    pieces.removeAttribute('clip-path');
    free.replaceChildren();
    // Tipped 40°, so "straight down" on screen is (-0.64, 0.77) inside the jar.
    const out = (p, i) => {
      const mx = rand(62, 108);
      const g = rand(170, 260);
      const r = rand(-200, 200);
      return p.animate([{ transform: at(+p.dataset.x, +p.dataset.y, +p.dataset.t) }, { transform: at(mx, 34, r / 2), offset: 0.4, easing: 'ease-in' }, { transform: at(mx - 0.64 * g, 34 + 0.77 * g, r), opacity: 0 }], {
        duration: rand(700, 1000),
        delay: i * 22,
        fill: 'forwards',
      }).finished;
    };
    const jobs = [...pieces.children].map(out);
    if (m.kind === 'level' && frac > 0) {
      jobs.push(level.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-90px)' }], { duration: 800, easing: 'ease-in', fill: 'forwards' }).finished);
      for (let i = 0; i < 9; i++) {
        const d = mood === 'RAINY' ? drop() : flake();
        Object.assign(d.dataset, { x: rand(60, 110), y: rand(120, 180), t: 0 });
        pieces.append(d);
        jobs.push(out(d, i));
      }
    }
    await Promise.all(jobs);
    draw(0, false);
    await jarG.animate([{ transform: 'rotate(-40deg)' }, { transform: 'rotate(5deg)', offset: 0.8 }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.3,.7,.3,1)' }).finished;
  }

  return {
    /** Show f (0–1) at once; animate only starts the fireflies wandering. */
    set: (f, animate) => queue(() => draw(f, animate)),
    /** Drop the season in up to f. */
    fill: (f) => queue(() => fill(f)),
    /** Tip the jar and pour it out (fireflies fly off). */
    pour: () => queue(pour),
    destroy() {
      alive = false;
      svg.getAnimations?.({ subtree: true }).forEach((a) => a.cancel());
      svg.replaceChildren();
    },
  };
}
