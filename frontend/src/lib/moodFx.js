// The mood's weather effect (F30): one full-screen canvas that ignores the pointer, plays for
// `ms` and removes itself. Time-based, so it runs at the same speed on any frame rate; it pauses
// while the tab is hidden (the clock only advances on visible frames).

const COUNTS = { rain: 40, petals: 22, leaves: 16, snow: 40, stars: 30, sun: 0 };
const rand = (a, b) => a + Math.random() * (b - a);

function makeParticles(effect, w, h) {
  return Array.from({ length: COUNTS[effect] ?? 0 }, () => ({
    x: rand(0, w),
    y: effect === 'stars' ? rand(0, h * 0.8) : rand(0, h), // spread over the screen: 2 s is too short to fall in
    speed: effect === 'rain' ? rand(900, 1300) : rand(60, 140),
    size: effect === 'snow' ? rand(1.5, 3.5) : effect === 'stars' ? rand(0.8, 1.8) : rand(4, 7),
    phase: rand(0, Math.PI * 2),
    spin: rand(-2, 2),
  }));
}

function draw(ctx, effect, parts, t, w, h, rgb) {
  const color = (a) => `rgba(${rgb}, ${a})`;
  if (effect === 'sun') {
    const r = Math.min(w, h) * (0.55 + 0.05 * Math.sin(t * 2));
    const g = ctx.createRadialGradient(w, 0, 0, w, 0, r);
    g.addColorStop(0, color(0.35));
    g.addColorStop(1, color(0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  for (const p of parts) {
    if (effect === 'stars') {
      ctx.fillStyle = color(0.25 + 0.6 * Math.abs(Math.sin(t * 3 + p.phase)));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    const y = ((p.y + p.speed * t) % (h + 40)) - 20; // wraps back to the top
    if (effect === 'rain') {
      const x = p.x - 0.18 * p.speed * t;
      ctx.strokeStyle = color(0.45);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y + 16);
      ctx.stroke();
      continue;
    }
    const x = p.x + Math.sin(t * 1.6 + p.phase) * 18;
    if (effect === 'snow') {
      ctx.fillStyle = color(0.75);
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    // petals (pink) and leaves (the tint): small rotating ellipses
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.phase + p.spin * t);
    ctx.fillStyle = effect === 'petals' ? 'rgba(244, 166, 192, 0.85)' : color(0.85);
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

let active = null;

/** Draw `effect` ('rain' | 'sun' | 'petals' | 'leaves' | 'snow' | 'stars') for `ms`, then clean up. */
export function playMood(effect, ms) {
  if (!effect || !(effect in COUNTS) || typeof document === 'undefined') return;
  active?.stop();

  const canvas = document.createElement('canvas');
  canvas.className = 'mood-fx';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '60' });
  document.body.appendChild(canvas);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);
  const rgb = getComputedStyle(document.documentElement).getPropertyValue('--mood-rgb').trim() || '241, 240, 236';
  const parts = makeParticles(effect, w, h);

  let elapsed = 0;
  let last = null;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    canvas.remove();
    if (active?.canvas === canvas) active = null;
  };
  const tick = (now) => {
    // Hidden tabs get no frames; cap each step so a long pause doesn't jump ahead.
    elapsed += last === null ? 0 : Math.min(now - last, 50);
    last = now;
    if (elapsed >= ms) return stop();
    const fadeIn = Math.min(1, elapsed / (ms * 0.15));
    const fadeOut = Math.min(1, (ms - elapsed) / (ms * 0.3));
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = Math.min(fadeIn, fadeOut);
    draw(ctx, effect, parts, elapsed / 1000, w, h, rgb);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  active = { canvas, stop };
}
