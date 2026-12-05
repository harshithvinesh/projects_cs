// Edit-mode water for the Overview board (spec §5.6; reference: prototype water-board-v3.html).
// Touching a card drops a bead of the intro blue onto it, which floods the card; a ripple
// simulation reacts to the cursor and to dragging; leaving pulls the water back into a drop that
// follows the cursor. Everything lives only while edit mode is on: createWaterFx() when it starts,
// destroy() when it ends.
import { WATER_RGB } from '../../../lib/brand.js';

const CELL = 5; // px per simulation cell
const DAMP = 0.985;
const STEP = 1 / 60;
const FALL_MS = 220;
const FALL_PX = 70;
const FLOOD_S = 0.55;
const RETRACT_S = 0.42;
const CHASE_MS = 650;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = (p) => 1 - Math.pow(1 - p, 3);
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Summer sky glints (Sunny mood): gold by day and evening, silver at night. */
export const GLINT_RGB = { sun: [255, 217, 138], moon: [238, 244, 255] };

/** How much a cell's highlight turns into a glint: 0 up to 40, rising to 1 at 120 (crests only). */
export function glintAmount(spec) {
  return clamp((spec - 40) / 80, 0, 1);
}

export function createWaterFx({ glints = null, rain = false } = {}) {
  const reduced = reducedMotion();
  const glint = glints ? GLINT_RGB[glints] : null;
  const overlay = document.createElement('canvas');
  overlay.className = 'water-fx';
  overlay.setAttribute('aria-hidden', 'true');
  document.body.appendChild(overlay);
  const fxc = overlay.getContext('2d');
  const mouse = { x: -999, y: -999 };
  const active = new Set();
  const drops = [];
  let raf = 0;
  let lastFrame = 0;

  const onPointerMove = (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  };
  const sizeOverlay = () => {
    const d = window.devicePixelRatio || 1;
    overlay.width = window.innerWidth * d;
    overlay.height = window.innerHeight * d;
  };
  sizeOverlay();
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('resize', sizeOverlay);

  function kick() {
    if (!raf) {
      lastFrame = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    for (const w of [...active]) w.step(dt, now);
    drawDrops(dt, now);
    raf = active.size || drops.length ? requestAnimationFrame(tick) : 0;
  }

  function dropFill(x, y, r) {
    const g = fxc.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.2);
    g.addColorStop(0, 'rgba(235,245,255,.95)');
    g.addColorStop(0.35, `rgb(${WATER_RGB})`);
    g.addColorStop(1, 'rgb(64,112,168)');
    return g;
  }

  function drawDrops(dt, now) {
    const d = window.devicePixelRatio || 1;
    fxc.setTransform(d, 0, 0, d, 0, 0);
    fxc.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const o = drops[i];
      const age = now - o.t0;
      if (o.kind === 'fall') {
        // a teardrop falling onto the touch point
        const u = Math.min(1, age / FALL_MS);
        const y = o.y - FALL_PX + FALL_PX * u * u;
        const r = 5;
        const s = 1 + u * 0.5;
        fxc.save();
        fxc.translate(o.x, y);
        fxc.scale(1 / Math.sqrt(s), s);
        fxc.translate(-o.x, -y);
        fxc.beginPath();
        fxc.moveTo(o.x, y - r * 2.4);
        fxc.quadraticCurveTo(o.x + r * 1.05, y - r * 0.6, o.x + r, y);
        fxc.arc(o.x, y, r, 0, Math.PI);
        fxc.quadraticCurveTo(o.x - r * 1.05, y - r * 0.6, o.x, y - r * 2.4);
        fxc.fillStyle = dropFill(o.x, y, r);
        fxc.fill();
        fxc.restore();
        if (u >= 1) {
          drops.splice(i, 1);
          drops.push({ kind: 'ring', x: o.x, y: o.y, t0: now });
          o.onLand();
        }
      } else if (o.kind === 'ring') {
        // a tiny splash where it lands
        const u = Math.min(1, age / 320);
        fxc.strokeStyle = `rgba(200,225,250,${0.7 * (1 - u)})`;
        fxc.lineWidth = 1.5;
        fxc.beginPath();
        fxc.ellipse(o.x, o.y, 4 + 16 * easeOut(u), 2 + 6 * easeOut(u), 0, 0, Math.PI * 2);
        fxc.stroke();
        if (u >= 1) drops.splice(i, 1);
      } else {
        // the retracted drop chases the cursor and shrinks into it
        const u = Math.min(1, age / CHASE_MS);
        const px0 = o.x;
        const py0 = o.y;
        const k = Math.min(1, dt * 11);
        o.x += (mouse.x - o.x) * k;
        o.y += (mouse.y - o.y) * k;
        const vx = (o.x - px0) / dt;
        const vy = (o.y - py0) / dt;
        const r = 7 * Math.pow(1 - u, 0.7);
        const st = Math.min(2, 1 + Math.hypot(vx, vy) / 1400);
        fxc.save();
        fxc.translate(o.x, o.y);
        fxc.rotate(Math.atan2(vy, vx));
        fxc.beginPath();
        fxc.ellipse(0, 0, r * st, r / Math.sqrt(st), 0, 0, Math.PI * 2);
        fxc.restore();
        fxc.globalAlpha = Math.min(1, (1 - u) * 3);
        fxc.fillStyle = dropFill(o.x, o.y, r);
        fxc.fill();
        fxc.globalAlpha = 1;
        if (u >= 1) drops.splice(i, 1);
      }
    }
  }

  // One card's water. `el` is the board card; the canvas goes inside its widget's .card so it sits
  // above the card's background and below its content.
  function attach(el) {
    const host = el.querySelector('.widget > *') || el;
    const canvas = document.createElement('canvas');
    canvas.className = 'water';
    canvas.setAttribute('aria-hidden', 'true');
    host.prepend(canvas);
    const ctx = canvas.getContext('2d');
    const off = document.createElement('canvas');
    const offc = off.getContext('2d');
    let W = 0;
    let H = 0;
    let gw = 0;
    let gh = 0;
    let cur = new Float32Array(16);
    let prev = new Float32Array(16);
    let img = null;
    let mode = 'dry'; // dry · fall · flood · wet · retract
    let p = 0;
    let cx = 0;
    let cy = 0;
    let ex = 0;
    let ey = 0;
    let withDrop = true;
    let t = 0;
    let acc = 0;
    let vx = 0;
    let vy = 0;
    let tvx = 0;
    let tvy = 0;
    let ax = 0;
    let ay = 0;
    let mx = null;
    let my = 0;
    let mt = 0;
    let hx = null;
    let hy = 0;
    let dead = false; // destroyed: a drop still falling must not bring it back

    function fit() {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w === W && h === H) return;
      const d = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(w * d));
      canvas.height = Math.max(1, Math.round(h * d));
      const ngw = Math.max(4, Math.ceil(w / CELL) + 1);
      const ngh = Math.max(4, Math.ceil(h / CELL) + 1);
      if (ngw !== gw || ngh !== gh) {
        // keep the waves when a card is resized
        const nc = new Float32Array(ngw * ngh);
        const np = new Float32Array(ngw * ngh);
        for (let y = 0; y < Math.min(gh, ngh); y += 1) {
          for (let x = 0; x < Math.min(gw, ngw); x += 1) {
            nc[y * ngw + x] = cur[y * gw + x];
            np[y * ngw + x] = prev[y * gw + x];
          }
        }
        cur = nc;
        prev = np;
        gw = ngw;
        gh = ngh;
        off.width = gw;
        off.height = gh;
        img = offc.createImageData(gw, gh);
      }
      W = w;
      H = h;
    }

    // A raised-cosine bump in the height field.
    function poke(lx, ly, amp, r) {
      const gx = lx / CELL;
      const gy = ly / CELL;
      const r2 = r * r;
      for (let y = Math.max(1, Math.floor(gy - r)); y <= Math.min(gh - 2, Math.ceil(gy + r)); y += 1) {
        for (let x = Math.max(1, Math.floor(gx - r)); x <= Math.min(gw - 2, Math.ceil(gx + r)); x += 1) {
          const d2 = (x - gx) ** 2 + (y - gy) ** 2;
          if (d2 < r2) cur[y * gw + x] += amp * 0.5 * (1 + Math.cos((Math.PI * Math.sqrt(d2)) / r));
        }
      }
    }

    // The 2D wave equation on two buffers.
    function simStep() {
      const n = prev;
      for (let y = 1; y < gh - 1; y += 1) {
        let i = y * gw + 1;
        for (let x = 1; x < gw - 1; x += 1, i += 1) {
          n[i] = ((cur[i - 1] + cur[i + 1] + cur[i - gw] + cur[i + gw]) * 0.5 - n[i]) * DAMP;
        }
      }
      prev = cur;
      cur = n;
    }

    const reach = () => Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));

    function forces() {
      // slosh: accelerating right piles water up on the left (and back when you stop)
      const A = clamp(ax, -7000, 7000);
      const B = clamp(ay, -7000, 7000);
      if (Math.abs(A) + Math.abs(B) > 60) {
        const k = 6e-5;
        for (let y = 1; y < gh - 1; y += 1) {
          const fy = B * (y / gh - 0.5);
          let i = y * gw + 1;
          for (let x = 1; x < gw - 1; x += 1, i += 1) cur[i] -= (A * (x / gw - 0.5) + fy) * k;
        }
      }
      // ripples start at the leading edge and run back through the card, opposite to the motion
      const sp = Math.hypot(vx, vy);
      if (sp > 40) {
        const ux = vx / sp;
        const uy = vy / sp;
        const s = Math.min(1.3, sp / 900);
        for (let k = 0; k < 6; k += 1) {
          const q = Math.random();
          const [lx, ly, nx, ny] = [
            [q * W, 3, 0, -1],
            [W - 3, q * H, 1, 0],
            [q * W, H - 3, 0, 1],
            [3, q * H, -1, 0],
          ][Math.floor(Math.random() * 4)];
          const w = nx * ux + ny * uy;
          if (w > 0.15) poke(lx, ly, -2.4 * s * w, 2.6);
        }
      }
      // the spreading front churns; still water keeps a faint shimmer
      if (mode === 'flood' || mode === 'retract') {
        const R = easeOut(p) * (reach() + 14);
        const a = Math.random() * Math.PI * 2;
        poke(cx + Math.cos(a) * R, cy + Math.sin(a) * R, mode === 'flood' ? 1.1 : -0.8, 2.2);
      }
      if (Math.random() < 0.2) poke(Math.random() * W, Math.random() * H, (Math.random() - 0.5) * 0.9, 2.2);
      // Rainy mood: small drops land on the water, about six a second
      if (rain && Math.random() < 0.1) poke(Math.random() * W, Math.random() * H, -3.2, 1.8);
    }

    function edge(R) {
      ctx.beginPath();
      const wob = p < 1 ? Math.min(1, R / 24) : 0;
      for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 60) {
        const r = R + (Math.sin(a * 7 + t * 3.1) * 4 + Math.sin(a * 3 - t * 2.3) * 3 + Math.sin(a * 13 + t * 5) * 1.2) * wob;
        const X = cx + Math.cos(a) * r;
        const Y = cy + Math.sin(a) * r;
        if (a === 0) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      }
      ctx.closePath();
    }

    function draw() {
      const d = window.devicePixelRatio || 1;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (mode === 'dry' || mode === 'fall') return;
      if (reduced) {
        ctx.fillStyle = `rgb(${WATER_RGB})`;
        ctx.fillRect(0, 0, W, H);
        return;
      }
      const data = img.data;
      const [R0, G0, B0] = WATER_RGB;
      for (let y = 0, i = 0; y < gh; y += 1) {
        const up = y > 0 ? -gw : 0;
        const dn = y < gh - 1 ? gw : 0;
        const depth = -16 * (y / gh) + 6;
        for (let x = 0; x < gw; x += 1, i += 1) {
          const l = x > 0 ? i - 1 : i;
          const r = x < gw - 1 ? i + 1 : i;
          const shade = (cur[l] - cur[r] + cur[i + up] - cur[i + dn]) * 0.5;
          const spec = shade > 0.35 ? (shade - 0.35) * (shade - 0.35) * 220 : 0;
          const lift = clamp(shade * 34 + cur[i] * 4 + depth + spec, -38, 70);
          const j = i * 4;
          data[j] = R0 + lift;
          data[j + 1] = G0 + lift;
          data[j + 2] = B0 + lift * 0.8;
          data[j + 3] = 255;
          if (glint) {
            const g = glintAmount(spec);
            if (g > 0) {
              data[j] += (glint[0] - data[j]) * g;
              data[j + 1] += (glint[1] - data[j + 1]) * g;
              data[j + 2] += (glint[2] - data[j + 2]) * g;
            }
          }
        }
      }
      offc.putImageData(img, 0, 0);
      const R = easeOut(p) * (reach() + 14);
      ctx.save();
      edge(R);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(off, -CELL / 2, -CELL / 2, gw * CELL, gh * CELL);
      ctx.restore();
      if (p < 1) {
        // foamy rim on the moving edge
        edge(R);
        ctx.strokeStyle = 'rgba(225,240,255,.18)';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(240,248,255,.8)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    const local = (x, y) => {
      const r = host.getBoundingClientRect();
      return [clamp(x - r.left, 0, r.width), clamp(y - r.top, 0, r.height)];
    };

    const api = {
      step(dt, now) {
        fit();
        t += dt;
        if (mode === 'flood') {
          p = Math.min(1, p + dt / FLOOD_S);
          if (p >= 1) mode = 'wet';
        } else if (mode === 'retract') {
          p = Math.max(0, p - dt / RETRACT_S);
          const k = Math.min(1, dt * 9);
          cx += (ex - cx) * k;
          cy += (ey - cy) * k;
          if (p <= 0) {
            mode = 'dry';
            cur.fill(0);
            prev.fill(0);
            if (withDrop) {
              const r = host.getBoundingClientRect();
              drops.push({ kind: 'chase', x: r.left + cx, y: r.top + cy, t0: now });
            }
          }
        }
        el.classList.toggle('wet', (mode === 'flood' || mode === 'wet' || mode === 'retract') && p > 0.3);
        if (mode === 'dry') {
          draw();
          active.delete(api);
          return;
        }
        // pointer stopped → target speed falls to 0
        tvx *= Math.pow(0.004, dt);
        tvy *= Math.pow(0.004, dt);
        const k = Math.min(1, dt * 14);
        const nvx = vx + (tvx - vx) * k;
        const nvy = vy + (tvy - vy) * k;
        ax = (nvx - vx) / dt;
        ay = (nvy - vy) / dt;
        vx = nvx;
        vy = nvy;
        if (!reduced) {
          acc += dt;
          while (acc >= STEP) {
            acc -= STEP;
            forces();
            simStep();
          }
        }
        draw();
      },
      enter(x, y) {
        if (dead) return;
        fit();
        active.add(api);
        kick();
        if (reduced) {
          mode = 'wet';
          p = 1;
          cx = W / 2;
          cy = H / 2;
          return;
        }
        if (mode === 'retract') {
          mode = 'flood';
          return;
        }
        if (mode !== 'dry') return;
        const [lx, ly] = local(x, y);
        const r = host.getBoundingClientRect();
        mode = 'fall';
        cur.fill(0);
        prev.fill(0);
        drops.push({
          kind: 'fall',
          x: r.left + lx,
          y: r.top + ly,
          t0: performance.now(),
          onLand() {
            if (dead || mode !== 'fall') return;
            cx = lx;
            cy = ly;
            p = 0;
            mode = 'flood';
            poke(cx, cy, -5, 4.5);
            active.add(api);
            kick();
          },
        });
      },
      leave(x, y, drop = true) {
        if (mode === 'fall') {
          mode = 'dry';
          return;
        }
        if (mode !== 'flood' && mode !== 'wet') return;
        if (reduced) {
          mode = 'retract';
          p = 0;
          withDrop = false;
          return;
        }
        [ex, ey] = local(x, y);
        withDrop = drop;
        mode = 'retract';
      },
      // the card is being dragged or resized
      move(x, y) {
        const now = performance.now();
        if (mx !== null) {
          const dt = Math.max(0.008, (now - mt) / 1000);
          tvx = (x - mx) / dt;
          tvy = (y - my) / dt;
        }
        mx = x;
        my = y;
        mt = now;
      },
      endMove() {
        mx = null;
      },
      // the cursor gliding over a wet card
      stir(x, y) {
        if (mode !== 'wet' && mode !== 'flood') {
          hx = null;
          return;
        }
        const r = host.getBoundingClientRect();
        const lx = x - r.left;
        const ly = y - r.top;
        if (hx !== null) {
          const dist = Math.hypot(lx - hx, ly - hy);
          if (dist > 1) poke(lx, ly, -Math.min(2.2, dist * 0.07), 2.4);
        }
        hx = lx;
        hy = ly;
      },
      get wet() {
        return mode !== 'dry';
      },
      destroy() {
        dead = true;
        mode = 'dry';
        active.delete(api);
        el.classList.remove('wet');
        canvas.remove();
      },
    };
    return api;
  }

  return {
    attach,
    pointer: () => ({ ...mouse }),
    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      active.clear();
      drops.length = 0;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', sizeOverlay);
      overlay.remove();
    },
  };
}
