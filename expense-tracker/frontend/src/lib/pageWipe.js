// Season page transitions (F30). Switching pages from the nav plays the mood's own sweep over the content
// (demo: docs/design/mood-demos/season-transitions.html), and the tab marker gets a small extra. Callers
// only run these with effects on and without reduced motion. Everything is plain DOM on document.body, so
// it never touches React's tree and is removed when done.

import { moonPhaseAt, skyAt } from './sky';
import { skyNow } from './skyClock';
import { moonLitPath } from './sunShape';

const rnd = (a, b) => a + Math.random() * (b - a);
function el(parent, css, html = '') {
  const d = document.createElement('div');
  d.style.cssText = `position:absolute;${css}`;
  if (html) d.innerHTML = html;
  parent.appendChild(d);
  return d;
}
const anim = (node, frames, opts) => node.animate(frames, { fill: 'forwards', easing: 'cubic-bezier(.65,0,.35,1)', ...opts });

const LEAF = '<svg viewBox="-13 -24 26 26" width="100%" height="100%"><path fill="currentColor" stroke="rgba(0,0,0,.35)" stroke-width=".8" d="M0,0 L-1,-6 L-9,-4 L-7,-8 L-12,-13 L-6,-13 L-7,-19 L-2,-15 L0,-23 L2,-15 L7,-19 L6,-13 L12,-13 L7,-8 L9,-4 L1,-6 Z"/></svg>';
export const FLOWER = `<svg viewBox="-10 -10 20 20" width="100%" height="100%">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-4.6" rx="3" ry="4.4" fill="var(--tint)" opacity=".9" transform="rotate(${a})"/>`).join('')}<circle r="2.2" fill="var(--bg)"/></svg>`;
const FLAKE = `<svg viewBox="-10 -10 20 20" width="100%" height="100%"><g stroke="#fff" stroke-width="1.3" stroke-linecap="round">${[0, 60, 120].map((a) => `<path transform="rotate(${a})" d="M0,-9 L0,9 M0,-6 l-2.5,-2.5 M0,-6 l2.5,-2.5 M0,6 l-2.5,2.5 M0,6 l2.5,2.5"/>`).join('')}</g></svg>`;
export const MOON = '<svg viewBox="-10 -10 20 20" width="100%" height="100%"><path fill="currentColor" d="M3,-8 A8.5,8.5 0 1 0 8,4 A7,7 0 1 1 3,-8 Z"/></svg>';

function ensureFilter() {
  if (document.getElementById('kym-rough')) return;
  document.body.insertAdjacentHTML(
    'beforeend',
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="kym-rough"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="22"/></filter></svg>',
  );
}

// Each sweep: cover(fx, origin) resolves once the page is hidden; uncover() reveals the new one.
const inOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const tween = (ms, fn) =>
  new Promise((done) => {
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      fn(inOut(t));
      if (t < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });

/** The Overview's moon, if it is on screen: centre and radius inside `fx`, in px. */
function skyMoon(fx) {
  const m = document.querySelector('.summer-sky__moon');
  if (!m) return null;
  const b = m.getBoundingClientRect(), f = fx.getBoundingClientRect();
  if (!b.width) return null;
  return { node: m, x: b.left - f.left + b.width / 2, y: b.top - f.top + b.height / 2, r: (b.width * 100) / 220 };
}

// Sunny at night (18:30–06:00, when the sky shows the moon): the moon grows from its spot and its lit edge
// thins to a new moon, covering the page in night; then it shrinks back as the crescent returns.
// Demo: docs/design/mood-demos/sunny-night-transitions.html (B).
function sunnyNight(fx) {
  const W = fx.clientWidth, H = fx.clientHeight;
  const p0 = moonPhaseAt(skyNow());
  const lit0 = Math.min(p0, 1 - p0); // how far from new moon; the crescent thins to 0 and comes back
  const waxing = p0 < 0.5;
  const phaseAt = (k) => (waxing ? lit0 * k : 1 - lit0 * k);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  svg.style.cssText = 'position:absolute;inset:0;overflow:visible';
  const g = document.createElementNS(ns, 'g');
  const disc = document.createElementNS(ns, 'circle');
  disc.setAttribute('fill', 'var(--bg)');
  disc.setAttribute('stroke', 'var(--line)');
  const lit = document.createElementNS(ns, 'path');
  lit.setAttribute('fill', 'var(--text)');
  g.append(disc, lit);
  svg.append(g);
  const corner = { x: W - Math.min(160, W * 0.2), y: 40, r: 0 };
  const draw = (at, r, k) => {
    g.setAttribute('transform', `translate(${at.x} ${at.y})`);
    disc.setAttribute('r', r);
    lit.setAttribute('d', moonLitPath(phaseAt(k), r));
  };
  const reach = (at) => Math.hypot(Math.max(at.x, W - at.x), Math.max(at.y, H - at.y)) + 24;
  let hidden;
  return {
    async cover() {
      const m = skyMoon(fx);
      const from = m ?? corner;
      hidden = m?.node;
      if (hidden) hidden.style.visibility = 'hidden';
      fx.appendChild(svg);
      const R = reach(from);
      await tween(700, (t) => draw(from, from.r + (R - from.r) * t, 1 - Math.min(1, t * 1.15)));
    },
    async uncover() {
      if (hidden) hidden.style.visibility = '';
      const m = skyMoon(fx);
      const to = m ?? corner;
      hidden = m?.node;
      if (hidden) hidden.style.visibility = 'hidden';
      const R = reach(to);
      await tween(740, (t) => draw(to, R + (to.r - R) * t, t));
      if (hidden) hidden.style.visibility = '';
    },
  };
}

const WIPES = {
  rainy(fx) {
    let sheet;
    return {
      async cover() {
        sheet = el(fx, 'inset:0;background:linear-gradient(180deg,color-mix(in srgb,var(--tint) 85%,#000),var(--tint));clip-path:inset(0 0 100% 0)');
        const streaks = el(sheet, 'inset:-40px 0 0 0;background:repeating-linear-gradient(100deg,transparent 0 12px,rgba(255,255,255,.28) 12px 13px,transparent 13px 31px)');
        anim(streaks, [{ transform: 'translateY(-40px)' }, { transform: 'translateY(0)' }], { duration: 300, iterations: 4, easing: 'linear', fill: 'none' });
        for (let k = 0; k < 26; k += 1) {
          const d = el(fx, `left:${rnd(0, 100)}%;top:-20px;width:2px;height:${rnd(12, 22)}px;border-radius:2px;background:#fff;opacity:.7`);
          anim(d, [{ transform: 'translateY(0)' }, { transform: `translateY(${fx.clientHeight + 40}px)` }], { duration: rnd(380, 620), delay: rnd(0, 250), easing: 'linear' });
        }
        await anim(sheet, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 420 }).finished;
      },
      uncover: () => anim(sheet, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)' }], { duration: 480, easing: 'cubic-bezier(.5,0,.75,0)' }).finished,
    };
  },
  sunny(fx, o) {
    let sun;
    const at = `${o.x}px ${o.y}px`;
    return {
      async cover() {
        sun = el(fx, `inset:0;background:radial-gradient(circle at ${at},#fff7dd 0,var(--tint) 22%,color-mix(in srgb,var(--tint) 75%,#000) 70%);clip-path:circle(0 at ${at})`);
        const rays = el(sun, `left:${o.x - 900}px;top:${o.y - 900}px;width:1800px;height:1800px;border-radius:50%;background:repeating-conic-gradient(from 0deg,rgba(255,255,255,.18) 0 6deg,transparent 6deg 18deg)`);
        anim(rays, [{ transform: 'rotate(0)' }, { transform: 'rotate(30deg)' }], { duration: 1000, easing: 'linear' });
        await anim(sun, [{ clipPath: `circle(0 at ${at})` }, { clipPath: `circle(150% at ${at})` }], { duration: 480, easing: 'cubic-bezier(.3,0,.2,1)' }).finished;
      },
      uncover: () => anim(sun, [{ opacity: 1, filter: 'brightness(1)' }, { opacity: 0, filter: 'brightness(1.6)' }], { duration: 420, easing: 'ease-out' }).finished,
    };
  },
  spring(fx) {
    let wash;
    return {
      async cover() {
        wash = el(fx, 'inset:0;background:linear-gradient(90deg,color-mix(in srgb,var(--tint) 70%,#fff),var(--tint));clip-path:inset(0 100% 0 0)');
        const W = fx.clientWidth, H = fx.clientHeight;
        for (let k = 0; k < 60; k += 1) {
          const s = rnd(9, 18);
          const p = el(fx, `left:-40px;top:${rnd(-20, H)}px;width:${s}px;height:${s * 0.7}px;border-radius:70% 0 70% 0;background:${k % 3 ? '#ffd6e4' : '#fff'}`);
          anim(p, [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${W + 80}px,${rnd(-60, 80)}px) rotate(${rnd(200, 720)}deg)` }], { duration: rnd(700, 1050), delay: rnd(0, 260), easing: 'cubic-bezier(.3,.1,.5,1)' });
        }
        await anim(wash, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 440, delay: 80 }).finished;
      },
      uncover: () => anim(wash, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 0 100%)' }], { duration: 480 }).finished,
    };
  },
  autumn(fx) {
    let band;
    const W = fx.clientWidth, H = fx.clientHeight;
    return {
      async cover() {
        band = el(fx, `top:-20%;bottom:-20%;left:0;width:${W * 1.7}px;background:linear-gradient(90deg,transparent,var(--tint) 18%,color-mix(in srgb,var(--tint) 80%,#5a2a0a) 82%,transparent);transform:translateX(${-W * 1.8}px) skewX(-14deg)`);
        for (let k = 0; k < 34; k += 1) {
          const s = rnd(14, 28);
          const l = el(fx, `left:-40px;top:${rnd(-30, H * 0.8)}px;width:${s}px;height:${s}px;color:${['#e98a4f', '#c9572a', '#f2b15a', '#8a6a4a'][k % 4]}`, LEAF);
          anim(l, [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${W * 0.5}px,${rnd(20, 90)}px) rotate(${rnd(90, 300)}deg)` }, { transform: `translate(${W + 80}px,${rnd(60, 160)}px) rotate(${rnd(300, 620)}deg)` }], { duration: rnd(900, 1300), delay: rnd(0, 280), easing: 'ease-in-out' });
        }
        await anim(band, [{ transform: `translateX(${-W * 1.8}px) skewX(-14deg)` }, { transform: `translateX(${-W * 0.35}px) skewX(-14deg)` }], { duration: 520 }).finished;
      },
      uncover: () => anim(band, [{ transform: `translateX(${-W * 0.35}px) skewX(-14deg)` }, { transform: `translateX(${W * 1.2}px) skewX(-14deg)` }], { duration: 560 }).finished,
    };
  },
  winter(fx) {
    let frost;
    return {
      async cover() {
        const W = fx.clientWidth, H = fx.clientHeight;
        const corner = (p) => `radial-gradient(circle at ${p},#000 var(--r),transparent calc(var(--r) + 2%))`;
        const mask = ['0 0', '100% 0', '0 100%', '100% 100%'].map(corner).join(',');
        frost = el(fx, `inset:0;background:radial-gradient(circle at 20% 30%,#fff 0,transparent 40%),radial-gradient(circle at 80% 70%,#fff 0,transparent 45%),linear-gradient(160deg,color-mix(in srgb,var(--tint) 70%,#fff),var(--tint));-webkit-mask:${mask};mask:${mask};--r:0%`);
        for (let k = 0; k < 24; k += 1) {
          const s = rnd(8, 18);
          const f = el(fx, `left:${rnd(0, W)}px;top:-24px;width:${s}px;height:${s}px`, FLAKE);
          anim(f, [{ transform: 'translateY(0) rotate(0)' }, { transform: `translate(${rnd(-30, 30)}px,${H + 40}px) rotate(${rnd(90, 240)}deg)` }], { duration: rnd(1000, 1500), delay: rnd(0, 300), easing: 'linear' });
        }
        const t0 = performance.now();
        await new Promise((res) => {
          const step = (t) => {
            const q = Math.min(1, (t - t0) / 520);
            frost.style.setProperty('--r', `${(1 - (1 - q) ** 3) * 80}%`);
            if (q < 1) requestAnimationFrame(step);
            else res();
          };
          requestAnimationFrame(step);
        });
      },
      uncover: () => anim(frost, [{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(10px)' }], { duration: 520, easing: 'ease-out' }).finished,
    };
  },
  night(fx) {
    let sky;
    return {
      async cover() {
        sky = el(fx, 'inset:0;background:linear-gradient(180deg,#0b0a1e,#1d1a45 70%,color-mix(in srgb,var(--tint) 40%,#1d1a45));clip-path:inset(0 0 100% 0)');
        for (let k = 0; k < 70; k += 1) {
          const s = rnd(1, 2.6);
          const st = el(sky, `left:${rnd(0, 100)}%;top:${rnd(0, 100)}%;width:${s}px;height:${s}px;border-radius:50%;background:#fff;opacity:${rnd(0.4, 1)}`);
          anim(st, [{ opacity: 0.3 }, { opacity: 1 }], { duration: rnd(300, 700), iterations: 4, direction: 'alternate', fill: 'none' });
        }
        const moon = el(sky, 'left:-60px;top:24%;width:54px;height:54px;color:#f4f0ff;filter:drop-shadow(0 0 12px var(--tint))', MOON);
        anim(moon, [{ transform: 'translate(0,20px)' }, { transform: `translate(${fx.clientWidth + 120}px,-30px)` }], { duration: 1200, easing: 'linear' });
        await anim(sky, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 480, easing: 'cubic-bezier(.4,0,.2,1)' }).finished;
      },
      uncover: () => anim(sky, [{ clipPath: 'inset(0 0 0 0)', opacity: 1 }, { clipPath: 'inset(0 0 100% 0)', opacity: 0.6 }], { duration: 520, easing: 'cubic-bezier(.6,0,.4,1)' }).finished,
    };
  },
  classic(fx, o) {
    let ink;
    return {
      async cover() {
        ensureFilter();
        const at = `${o.x + 20}px ${o.y + 20}px`;
        ink = el(fx, `inset:-20px;background:var(--text);clip-path:circle(0 at ${at});filter:url(#kym-rough)`);
        for (let k = 0; k < 14; k += 1) {
          const s = rnd(4, 14), a = rnd(0, Math.PI * 2), r = rnd(60, 260);
          const d = el(fx, `left:${o.x}px;top:${o.y}px;width:${s}px;height:${s}px;border-radius:50%;background:var(--text)`);
          anim(d, [{ transform: 'translate(0,0)' }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 40}px)` }], { duration: 380, easing: 'cubic-bezier(.2,.7,.3,1)' });
        }
        await anim(ink, [{ clipPath: `circle(0 at ${at})` }, { clipPath: `circle(160% at ${at})` }], { duration: 520, easing: 'cubic-bezier(.5,0,.3,1)' }).finished;
      },
      async uncover() {
        [...fx.children].forEach((d) => d !== ink && d.remove());
        const at = `${fx.clientWidth + 20}px ${fx.clientHeight + 20}px`;
        await anim(ink, [{ clipPath: `circle(160% at ${at})` }, { clipPath: `circle(0 at ${at})` }], { duration: 520, easing: 'cubic-bezier(.6,0,.4,1)' }).finished;
      },
    };
  },
};

let running = false;

/**
 * Plays the mood's sweep over `area` (a DOMRect in viewport px), calls swap() while the page is hidden,
 * then reveals it. origin: the clicked tab's centre in viewport px. Returns false if one is already running.
 */
export async function runPageWipe(mood, { area, origin }, swap) {
  if (running) return false;
  running = true;
  const fx = document.createElement('div');
  fx.setAttribute('aria-hidden', 'true');
  fx.style.cssText = `position:fixed;left:${area.left}px;top:${area.top}px;width:${area.width}px;height:${area.height}px;z-index:60;pointer-events:none;overflow:hidden`;
  document.body.appendChild(fx);
  try {
    const night = mood === 'sunny' && skyAt(skyNow()).body === 'moon';
    const w = (night ? sunnyNight : (WIPES[mood] ?? WIPES.classic))(fx, { x: origin.x - area.left, y: Math.max(0, origin.y - area.top) });
    await w.cover();
    swap();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await w.uncover();
  } finally {
    fx.remove();
    running = false;
  }
  return true;
}

/** The small extra on the nav when the active tab changes (drop, rays, petals, leaf, sparkles, stars). */
export function tabFx(mood, deco, from, to) {
  if (!deco || !from || !to || from === to) return;
  const H = deco.clientHeight;
  const fromC = from.offsetLeft + from.offsetWidth / 2, toC = to.offsetLeft + to.offsetWidth / 2;
  const gone = (a, n) => a.finished.then(() => n.remove(), () => n.remove());
  if (mood === 'rainy') {
    const d = el(deco, `left:${toC - 3}px;top:-26px;width:6px;height:9px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:var(--tint)`);
    gone(anim(d, [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(30px)', opacity: 1 }, { transform: 'translateY(32px) scale(1.6,.4)', opacity: 0 }], { duration: 650, delay: 250, easing: 'ease-in' }), d);
  } else if (mood === 'sunny') {
    for (let k = 0; k < 12; k += 1) {
      const r = el(deco, `left:${toC - 1}px;top:${H / 2 - 5}px;width:2px;height:10px;border-radius:2px;background:var(--tint);transform-origin:1px 5px`);
      const rot = `rotate(${k * 30 + 90}deg)`;
      gone(anim(r, [{ transform: `${rot} translateY(0)`, opacity: 0 }, { transform: `${rot} translateY(${-to.offsetWidth / 2 - 6}px)`, opacity: 1 }, { transform: `${rot} translateY(${-to.offsetWidth / 2 - 14}px)`, opacity: 0 }], { duration: 600, delay: 300, easing: 'ease-out' }), r);
    }
  } else if (mood === 'spring') {
    for (let k = 0; k < 5; k += 1) {
      const p = el(deco, `left:${from.offsetLeft + 12}px;top:${H / 2 - 3}px;width:7px;height:5px;border-radius:70% 0 70% 0;background:#ffd6e4`);
      gone(anim(p, [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${rnd(-14, 14)}px,${rnd(24, 40)}px) rotate(${rnd(90, 300)}deg)`, opacity: 0 }], { duration: rnd(700, 1000), easing: 'ease-in' }), p);
    }
  } else if (mood === 'autumn') {
    const l = el(deco, `left:${fromC - 8}px;top:-10px;width:16px;height:16px;color:var(--tint)`, LEAF);
    gone(anim(l, [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${(toC - fromC) * 0.5}px,-14px) rotate(160deg)` }, { transform: `translate(${toC - fromC}px,4px) rotate(330deg)`, opacity: 1 }, { transform: `translate(${toC - fromC}px,20px) rotate(360deg)`, opacity: 0 }], { duration: 900, easing: 'ease-in-out' }), l);
  } else if (mood === 'winter') {
    for (let k = 0; k < 6; k += 1) {
      const s = rnd(7, 11);
      const f = el(deco, `left:${to.offsetLeft + rnd(4, to.offsetWidth - 10)}px;top:${rnd(-12, H)}px;width:${s}px;height:${s}px`, FLAKE);
      gone(anim(f, [{ transform: 'scale(0) rotate(0)', opacity: 0 }, { transform: 'scale(1) rotate(60deg)', opacity: 1 }, { transform: 'scale(.4) rotate(120deg)', opacity: 0 }], { duration: 900, delay: 250 + k * 70 }), f);
    }
  } else if (mood === 'night') {
    for (let k = 0; k < 7; k += 1) {
      const s = rnd(2, 3.5);
      const st = el(deco, `left:${to.offsetLeft + rnd(-6, to.offsetWidth + 6)}px;top:${rnd(-10, H + 6)}px;width:${s}px;height:${s}px;border-radius:50%;background:var(--tint)`);
      gone(anim(st, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: 1000, delay: 250 + k * 90 }), st);
    }
  }
}
