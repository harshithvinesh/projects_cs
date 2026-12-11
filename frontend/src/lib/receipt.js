// The receipt (demo: docs/design/mood-demos/receipt-print.html). After Quick add saves, a thermal-style
// receipt prints out of the nav bar in bursts (a pause after each section), swaying a little as it hangs;
// it tears off one side first, flutters, then folds up and files itself into the page it belongs to
// (Transactions, or Clients for a session), which gives a small bounce. Decorative only. Never with
// effects off or reduced motion.
import { effectsAllowed } from './celebrate.js';
import { formatINR, formatMethod } from './money.js';
import { SEASON } from './seasonMarks.js';
import '../styles/receipt.css';

let current = null;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const up = (t, n) => esc(String(t ?? '').toUpperCase().slice(0, n));
const day = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' }).toUpperCase();
const stamp = () =>
  new Date()
    .toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })
    .toUpperCase();
const money = (paise) => `<span class="money">${esc(formatINR(paise))}</span>`;
const row = (l, r, cls = '') => `<div class="receipt__row ${cls}"><span>${l}</span>${r != null ? `<span>${r}</span>` : ''}</div>`;
const RULE = '<div class="receipt__rule"></div>';

/** r: { kind: 'EXPENSE'|'INCOME', id, title, category, method, date, amountPaise } or
 *     { kind: 'SESSION', id, client, date, feePaise, tdsPaise, paid } */
function receiptHtml(r) {
  const mood = document.documentElement.dataset.mood || 'classic';
  const mark = `<svg class="receipt__mark" viewBox="0 0 24 24">${SEASON[mood] ?? SEASON.classic}</svg>`;
  const head = `<p class="receipt__brand">${mark}Know your money</p>
    <p class="receipt__c receipt__muted">No. ${up(String(r.id || '').slice(-4), 4)} · ${stamp()}</p>${RULE}`;
  const body =
    r.kind === 'SESSION'
      ? row(`SESSION · ${up(r.client, 16)}`) +
        row('FEE', money(r.feePaise), 'receipt__muted') +
        row('TDS', `−${money(r.tdsPaise)}`, 'receipt__muted') +
        RULE +
        row(r.paid ? 'RECEIVED' : 'TO RECEIVE', money(r.feePaise - r.tdsPaise), 'receipt__total') +
        row(day(r.date), r.paid ? 'PAID' : 'UNPAID', 'receipt__muted')
      : row(up(r.title, 24)) +
        row(up(r.category || 'Uncategorised', 14), up(formatMethod(r.method), 12), 'receipt__muted') +
        RULE +
        row(r.kind === 'EXPENSE' ? 'SPENT' : 'RECEIVED', money(r.amountPaise), 'receipt__total') +
        row(day(r.date), null, 'receipt__muted');
  return `${head}${body}${RULE}<div class="receipt__bars"></div><p class="receipt__c receipt__muted">*** THANK YOU ***</p>`;
}

// The nav that's on screen: the floating bar (computers) or the pill (phones).
function bar() {
  for (const el of document.querySelectorAll('.isle, .tabbar')) {
    const b = el.getBoundingClientRect();
    if (b.width > 0 && getComputedStyle(el).display !== 'none') return el;
  }
  return null;
}

/** Print a receipt for something Quick add just saved. Returns quietly when it shouldn't play. */
export async function printReceipt(r) {
  if (!effectsAllowed()) return;
  const nav = bar();
  if (!nav) return;
  current?.remove();

  const b = nav.getBoundingClientRect();
  const down = b.top < innerHeight / 2; // the top bar prints down, the phone pill prints up
  const feed = document.createElement('div');
  feed.className = `receipt-feed${down ? '' : ' is-up'}`;
  feed.setAttribute('aria-hidden', 'true');
  const width = Math.min(240, innerWidth - 48);
  feed.style.left = `${b.left + b.width / 2 - width / 2}px`;
  feed.style.width = `${width}px`;
  if (down) feed.style.top = `${b.bottom - 2}px`;
  else feed.style.bottom = `${innerHeight - b.top - 2}px`;
  const hang = document.createElement('div');
  hang.className = 'receipt-hang';
  hang.style.transformOrigin = down ? '50% 0' : '50% 100%';
  const paper = document.createElement('div');
  paper.className = 'receipt';
  paper.innerHTML = receiptHtml(r);
  const mouth = document.createElement('span');
  mouth.className = 'receipt-mouth';
  hang.append(paper);
  feed.append(hang, mouth);
  document.body.append(feed);
  current = feed;
  const alive = () => current === feed;

  const h = paper.offsetHeight;
  feed.style.height = `${h + 8}px`;
  if (!down) paper.style.marginTop = '8px';
  mouth.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 160, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
  await wait(140);

  // 1. Print in bursts, like a real thermal printer: a run of short steps per section, then a beat.
  // Sections end at each dashed rule; the beat after the total is a touch longer.
  const top = paper.getBoundingClientRect().top;
  const stops = [...paper.querySelectorAll('.receipt__rule')].map((el) => Math.round(el.getBoundingClientRect().bottom - top));
  const cuts = [...new Set([...stops.filter((y) => y > 0 && y < h), h])].sort((a, b) => a - b);
  const STEP = 9, PER = 34;
  const frames = [];
  let t = 0, y = 0;
  const at = (dist) => `translateY(${down ? dist - h : h + 8 - dist}px)`;
  frames.push({ t: 0, transform: at(0) });
  cuts.forEach((cut, i) => {
    const n = Math.max(1, Math.round((cut - y) / STEP));
    frames[frames.length - 1].easing = `steps(${n}, end)`;
    t += n * PER;
    frames.push({ t, transform: at(cut) });
    y = cut;
    if (i < cuts.length - 1) {
      t += i === cuts.length - 2 ? 200 : 120;
      frames.push({ t, transform: at(cut) });
    }
  });
  const total = t;
  const printing = paper.animate(frames.map(({ t: ft, ...k }) => ({ ...k, offset: ft / total })), { duration: total, fill: 'forwards' });
  // It sways a little as it hangs, more as it gets longer.
  const sw = down ? 1 : -1;
  hang.animate(
    [
      { transform: 'rotate(0deg)' },
      { transform: `rotate(${0.4 * sw}deg)`, offset: 0.35 },
      { transform: `rotate(${-0.7 * sw}deg)`, offset: 0.7 },
      { transform: `rotate(${0.9 * sw}deg)`, offset: 0.9 },
      { transform: `rotate(${-0.3 * sw}deg)` },
    ],
    { duration: total + 600, easing: 'ease-in-out', fill: 'forwards' },
  );
  await printing.finished;
  if (!alive()) return;
  await wait(380);
  if (!alive()) return;

  // 2. Tear, one side first: the right side gives (a tilt about the left corner), then the left.
  const edge = down ? '0 0' : '0 100%';
  paper.style.transformOrigin = edge;
  await paper.animate([{ transform: 'none' }, { transform: `rotate(${2.4 * sw}deg) translateY(${3 * sw}px)` }], { duration: 120, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' }).finished;
  if (!alive()) return;
  paper.classList.add(down ? 'is-torn-top' : 'is-torn-bottom');
  feed.style.clipPath = 'none'; // torn free: it may now cross the bar
  mouth.animate([{ opacity: 1 }, { opacity: 0, transform: 'scaleX(.6)' }], { duration: 300, fill: 'forwards' });
  paper.style.transformOrigin = '50% 50%';
  // Free: it drops a little and flutters like a slip of paper.
  const flutter = [
    { transform: `translateY(${3 * sw}px) rotate(${2.4 * sw}deg)` },
    { transform: `translateY(${16 * sw}px) rotate(${-4 * sw}deg)`, offset: 0.4 },
    { transform: `translateY(${24 * sw}px) rotate(${3 * sw}deg)`, offset: 0.75 },
    { transform: `translateY(${28 * sw}px) rotate(${-1.5 * sw}deg)` },
  ];
  await paper.animate(flutter, { duration: 460, easing: 'ease-in-out', fill: 'forwards' }).finished;
  if (!alive()) return;

  // 3. Fold it up and file it into the page it belongs to, or let it fall away.
  const path = r.kind === 'SESSION' ? '/clients' : '/transactions';
  const to = nav.querySelector(`[data-to="${path}"], a[href="${path}"]`);
  const pb = paper.getBoundingClientRect();
  const tb = to?.getBoundingClientRect();
  const dx = tb ? tb.left + tb.width / 2 - (pb.left + pb.width / 2) : 0;
  const dy = tb ? tb.top + tb.height / 2 - (pb.top + pb.height / 2) : 80 * sw;
  const s = tb ? Math.max(0.06, (tb.height * 0.8) / pb.width) : 0.6;
  const from = `translateY(${28 * sw}px) rotate(${-1.5 * sw}deg)`;
  await paper.animate(
    [
      { transform: `perspective(700px) ${from}`, opacity: 1 },
      // the fold: it tips back and flattens, like paper folded in half
      { transform: `perspective(700px) translate(${dx * 0.15}px, ${28 * sw + 10 * sw}px) rotateX(${62 * sw}deg) scale(.82)`, opacity: 1, offset: 0.35, easing: 'cubic-bezier(.5,0,.3,1)' },
      { transform: `perspective(700px) translate(${dx}px, ${dy}px) rotateX(${84 * sw}deg) rotate(${dx >= 0 ? 8 : -8}deg) scale(${s})`, opacity: 0.2 },
    ],
    { duration: 640, fill: 'forwards' },
  ).finished;
  feed.remove();
  if (current === feed) current = null;
  // The tab takes it in.
  to?.animate([{ transform: 'none' }, { transform: 'translateY(2px) scale(1.12)' }, { transform: 'scale(.97)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.7,.4,1)' });
}
