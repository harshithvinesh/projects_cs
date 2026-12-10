// The splashes written down: a running balance across the page. The last point is where the night closes.
import { INK, PAPER, WATER, mix, seg } from './math.js';
import { chartEntries, signed } from './money.js';

const START = 42000;

export function chartPoints({ W, H }, log) {
  const small = W < 600;
  let sum = START;
  const points = [{ sum }, ...chartEntries(log, small ? 4 : 7).map((entry) => ({ sum: (sum += entry.amount), entry }))];
  const low = Math.min(...points.map((p) => p.sum));
  const high = Math.max(...points.map((p) => p.sum));
  return points.map((p, i) => ({
    ...p,
    x: mix(W * (small ? 0.13 : 0.15), W * 0.87, i / (points.length - 1)),
    y: mix(H * 0.83, H * (small ? 0.5 : 0.53), (p.sum - low) / (high - low || 1)),
  }));
}

export function drawChart(c, view, points, t) {
  if (t <= 0) return;
  const small = view.W < 600;
  const last = points.at(-1);
  const end = mix(points[0].x, last.x, t);
  c.save();
  c.beginPath();
  c.rect(0, 0, end, view.H);
  c.clip();
  c.beginPath();
  c.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const mid = (a.x + b.x) / 2;
    c.bezierCurveTo(mid, a.y, mid, b.y, b.x, b.y);
  }
  c.strokeStyle = INK;
  c.lineWidth = 2.5;
  c.stroke();
  c.restore();

  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  for (const p of points.slice(1)) {
    const { amount, label, mine } = p.entry;
    c.globalAlpha = p === last ? seg(t, 0.95, 1) : seg(end, p.x - 4, p.x + 30);
    if (p !== last) {
      c.beginPath();
      c.arc(p.x, p.y, mine ? 6 : 4, 0, Math.PI * 2);
      c.fillStyle = mine ? WATER : PAPER;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = INK;
      c.stroke();
    }
    const write = (text, y, font, colour) => {
      c.font = font;
      c.lineWidth = 6;
      c.strokeStyle = PAPER;
      c.strokeText(text, p.x, y);
      c.fillStyle = colour;
      c.fillText(text, p.x, y);
    };
    const off = small ? 22 : 26;
    const y = amount > 0 ? p.y - off - 13 : p.y + off + 4;
    write(signed(amount), y, `500 ${small ? 13 : 16}px "Anek Latin", sans-serif`, INK);
    write(mine ? 'you' : label.split(',')[0].toLowerCase(), y + (small ? 14 : 17), `500 ${small ? 10 : 11}px "JetBrains Mono", monospace`, mine ? '#2f6fae' : '#6d6c66');
  }
  c.globalAlpha = 1;
}
