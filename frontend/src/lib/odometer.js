// Odometer numbers (demo: docs/design/mood-demos/odometer.html). Each digit is a drum, keyed by its place
// from the right, so ₹9,999 → ₹10,000 rolls every drum and a new one slides in on the left. Lower places
// spin whole turns on a big change, the top ones barely move; up when the amount grows, down when it
// shrinks, with a hair of overshoot. Plain DOM, driven from components/ui/Odometer.jsx.
const REPEAT = 7; // each drum holds 0–9 seven times: room for two whole turns either way
const MID = 3; // a drum rests on the middle set
const ROW = 1.1; // em per row

const rowAt = (col, row) => (col.style.transform = `translateY(${-row * ROW}em)`);

function charWidth(host, ch) {
  const m = document.createElement('span');
  m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
  m.textContent = ch;
  host.append(m);
  const w = m.getBoundingClientRect().width;
  m.remove();
  return w;
}

function makeSlot(kind, ch) {
  const node = document.createElement('span');
  node.className = 'odo__slot';
  if (kind === 'digit') {
    const col = document.createElement('span');
    col.className = 'odo__col';
    col.innerHTML = Array.from({ length: REPEAT * 10 }, (_, i) => `<span>${i % 10}</span>`).join('');
    node.append(col);
  } else node.textContent = ch;
  return node;
}

/** Make host an odometer. Returns set(text, { roll, diff, up }) where diff is the size of the change. */
export function createOdometer(host) {
  const slots = new Map(); // key → { node, kind, digit, row }
  return function set(text, { roll = false, diff = 0, up = true } = {}) {
    const keyed = [];
    let place = 0;
    for (let i = text.length - 1; i >= 0; i -= 1) {
      const ch = text[i];
      if (/\d/.test(ch)) keyed.unshift({ key: `d${place}`, kind: 'digit', ch, place: place++ });
      else keyed.unshift({ key: /[,.]/.test(ch) ? `${ch}${place}` : ch, kind: 'fixed', ch });
    }
    const keep = new Set(keyed.map((k) => k.key));
    for (const [key, s] of slots) {
      if (keep.has(key)) continue;
      slots.delete(key);
      if (!roll) { s.node.remove(); continue; }
      s.node.style.width = `${s.node.getBoundingClientRect().width}px`;
      requestAnimationFrame(() => { s.node.style.width = '0px'; s.node.style.opacity = 0; });
      setTimeout(() => s.node.remove(), 480);
    }
    let prev = null;
    keyed.forEach((k, idx) => {
      let s = slots.get(k.key);
      if (!s) {
        s = { node: makeSlot(k.kind, k.ch), kind: k.kind, digit: 0, row: MID * 10 };
        slots.set(k.key, s);
        if (prev) prev.after(s.node);
        else host.prepend(s.node);
        if (roll) { // slide in from nothing
          const w = charWidth(host, k.ch);
          s.node.style.width = '0px';
          s.node.style.opacity = 0;
          requestAnimationFrame(() => { s.node.style.width = `${w}px`; s.node.style.opacity = 1; });
          setTimeout(() => (s.node.style.width = ''), 500);
        }
      } else if (prev ? prev.nextSibling !== s.node : host.firstChild !== s.node) {
        if (prev) prev.after(s.node);
        else host.prepend(s.node);
      }
      prev = s.node;
      if (k.kind !== 'digit') return;
      const col = s.node.firstChild;
      const d = Number(k.ch);
      if (!roll) { s.digit = d; s.row = MID * 10 + d; rowAt(col, s.row); return; }
      const turns = Math.min(2, Math.floor(diff / 10 ** (k.place + 1)));
      const step = up ? (d - s.digit + 10) % 10 : -((s.digit - d + 10) % 10);
      const target = s.row + step + (up ? 1 : -1) * turns * 10;
      s.digit = d;
      if (target === s.row) return;
      const from = s.row;
      const over = up ? 0.12 : -0.12;
      rowAt(col, target);
      col.getAnimations().forEach((a) => a.cancel());
      col
        .animate(
          [
            { transform: `translateY(${-from * ROW}em)` },
            { transform: `translateY(${-(target + over) * ROW}em)`, offset: 0.82, easing: 'cubic-bezier(.3,.6,.2,1)' },
            { transform: `translateY(${-target * ROW}em)` },
          ],
          { duration: 900 + Math.min(500, Math.abs(target - from) * 18), delay: idx * 25, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'backwards' },
        )
        .finished.then(() => { if (s.digit === d) { s.row = MID * 10 + d; rowAt(col, s.row); } }, () => {});
      s.row = target;
    });
  };
}
