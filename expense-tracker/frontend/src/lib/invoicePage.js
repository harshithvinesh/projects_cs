// The invoice page (F20, demo: docs/design/mood-demos/invoices.html, Season). Drawn on a canvas so the
// preview and the PDF are the same picture. Always light, in the mood it was made in. Measures are in
// hundredths of the page's width.
import { encode } from 'uqr';
import { invoiceINR, jpegToPdf, pdfName, upiLink } from './invoicePdf.js';
import { moodById } from './moods.js';
import { SEASON } from './seasonMarks.js';

const WIDTH = 1654; // A4 at 200 dpi
const HEIGHT = 2339;
const U = WIDTH / 100;
const INK = '#14130f';
const SOFT = '#66645c';
const LINE = '#d9d6cc';
const RED = '#b3372a';
const SANS = '"Anek Latin", system-ui, sans-serif';
const SERIF = '"Instrument Serif", Georgia, serif';
const MONO = '"JetBrains Mono", monospace';

// The marks hanging from the top: string position, string length, size
const HANG = [[48, 12, 4], [56, 21, 6], [64, 9, 3.5], [71, 17, 5], [78, 24, 4], [85, 11, 6], [92, 19, 4.5], [97, 7, 3.5]];

const longDay = (date) =>
  new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

function loadMark(mood, tint) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="${tint}" stroke-width="1.8" stroke-linecap="round" color="${tint}">${SEASON[mood.toLowerCase()]}</svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return img.decode().then(() => img);
}

// The canvas only draws fonts that are already loaded. Without them (offline) it falls back to the system's.
const loadFonts = (text) =>
  Promise.allSettled([`400 20px ${SANS}`, `500 20px ${SANS}`, `600 20px ${SANS}`, `italic 400 20px ${SERIF}`, `600 20px ${MONO}`].map((f) => document.fonts.load(f, text)));

/** Loads what the page needs, then returns a function that draws it. */
export async function prepareInvoice(inv) {
  const mood = moodById(inv.mood);
  const tint = mood.tintLight ?? '#0d0d0c'; // Classic is plain ink
  const [mark] = await Promise.all([
    loadMark(mood.id, tint),
    loadFonts(`Invoice ₹−,./0123456789 PAIDCANCELLED ${inv.fromName} ${inv.clientName} abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ`),
  ]);
  return (canvas) => draw(canvas, inv, tint, mark);
}

function draw(canvas, inv, tint, mark) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const c = canvas.getContext('2d');
  c.scale(U, U);
  c.textBaseline = 'alphabetic';
  const text = (value, x, y, { size = 1.85, weight = 400, color = INK, align = 'left', font = SANS, italic = false } = {}) => {
    c.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`;
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(value, x, y);
  };
  // Up to three lines; the last one is squeezed to fit if the name is longer still.
  const wrapped = (value, x, y, width, opts) => {
    c.font = `${opts.weight} ${opts.size}px ${SANS}`;
    const lines = [''];
    for (const word of value.split(/\s+/)) {
      const next = `${lines.at(-1)} ${word}`.trim();
      if (lines.at(-1) && lines.length < 3 && c.measureText(next).width > width) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    text('', x, y, opts); // sets the style
    lines.forEach((line, i) => c.fillText(line, x, y + i * opts.size * 1.3, width));
  };

  c.fillStyle = '#fff';
  c.fillRect(0, 0, 100, 142);
  c.globalAlpha = 0.13;
  c.fillStyle = tint;
  c.fillRect(0, 0, 100, 32);
  c.globalAlpha = 1;
  for (const [x, y, size] of HANG) {
    c.fillRect(x - 0.09, 0, 0.18, y);
    c.drawImage(mark, x - size / 2, y - size * 0.1, size, size);
  }
  text('Invoice', 8, 14, { size: 7.6, font: SERIF, italic: true });

  text('From', 8, 37.8, { size: 1.6, color: SOFT });
  wrapped(inv.fromName, 8, 40.8, 26, { size: 2.3, weight: 500 });
  text('To', 37.5, 37.8, { size: 1.6, color: SOFT });
  wrapped(inv.clientName, 37.5, 40.8, 26, { size: 2.3, weight: 500 });
  [['No.', inv.number], ['Date', longDay(inv.issuedAt)], ['Pay by', longDay(inv.dueAt)]].forEach(([label, value], i) => {
    const y = 38 + i * 2.8;
    text(value, 92, y, { align: 'right' });
    text(label, 79, y, { align: 'right', color: SOFT });
  });

  const top = 52;
  if (!inv.lines.length) {
    text('Tick a session to add it here.', 50, top + 8, { align: 'center', color: SOFT });
    return;
  }
  // Rows get closer together so that 20 sessions still fit above the QR code.
  const row = Math.min(5.4, 42 / inv.lines.length);
  inv.lines.forEach((line, i) => {
    const y = top + i * row;
    c.fillStyle = LINE;
    c.fillRect(8, y, 84, 0.12);
    const mid = y + row / 2 + 0.65;
    text(`Consultation, ${longDay(line.date)}`, 8, mid);
    text(invoiceINR(line.feePaise), 92, mid, { align: 'right' });
  });

  let y = top + inv.lines.length * row + 3.6;
  const total = (label, value) => {
    text(label, 52, y);
    text(value, 90, y, { align: 'right' });
    y += 4;
  };
  total('Total', invoiceINR(inv.feePaise));
  if (inv.tdsPaise) total('TDS you deduct', `−${invoiceINR(inv.tdsPaise)}`);
  c.fillStyle = tint;
  c.beginPath();
  c.roundRect(50, y - 1.8, 42, 7, 1.4);
  c.fill();
  text('To pay', 52, y + 2.7, { size: 2.9, weight: 500, color: '#fff' });
  text(invoiceINR(inv.payPaise), 90, y + 2.7, { size: 2.9, weight: 500, color: '#fff', align: 'right' });

  // Nothing to scan once it's paid or cancelled, so nobody pays twice.
  const open = inv.status !== 'PAID' && inv.status !== 'CANCELLED';
  if (open && inv.upiId && inv.payPaise > 0) {
    const { data, size } = encode(upiLink(inv), { ecc: 'M', border: 0 });
    const cell = 18 / size;
    c.fillStyle = INK;
    c.beginPath(); // one shape, so there are no hairlines between the squares
    data.forEach((cells, r) => cells.forEach((on, col) => on && c.rect(8 + col * cell, 115 + r * cell, cell, cell)));
    c.fill();
    text(`Scan to pay ${invoiceINR(inv.payPaise)}`, 31, 120.6, { size: 2.6, weight: 500 });
    text('Any UPI app. The amount is filled in.', 31, 124);
    text('Or send it to', 31, 126.8);
    const x = 31 + c.measureText('Or send it to ').width;
    c.fillText(inv.upiId, x, 126.8, 92 - x);
    text('Thank you!', 31, 129.6, { size: 1.6, color: SOFT });
  }

  if (inv.status === 'PAID') stamp(c, 'PAID', tint, inv.paidAt && longDay(inv.paidAt).toUpperCase());
  if (inv.status === 'CANCELLED') stamp(c, 'CANCELLED', RED);
}

function stamp(c, word, color, date) {
  const size = date || word === 'PAID' ? 7 : 5.4;
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = color;
  c.strokeStyle = color;
  c.lineWidth = 0.7;
  c.textAlign = 'center';
  c.font = `600 ${size}px ${SANS}`;
  const width = c.measureText(word).width + 6;
  const height = date ? 11.4 : size + 3;
  c.translate(10 + width / 2, 101);
  c.rotate((-9 * Math.PI) / 180);
  c.beginPath();
  c.roundRect(-width / 2, -height / 2, width, height, 1.2);
  c.stroke();
  c.fillText(word, 0, date ? 1.2 : size * 0.35);
  c.font = `600 1.7px ${MONO}`;
  if (date) c.fillText(date, 0, 4);
  c.restore();
}

/** The finished invoice as a PDF file, ready to share or save. */
export async function invoiceFile(inv) {
  const canvas = document.createElement('canvas');
  (await prepareInvoice(inv))(canvas);
  const jpeg = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the PDF. Please try again.'))), 'image/jpeg', 0.92);
  });
  const pdf = jpegToPdf(new Uint8Array(await jpeg.arrayBuffer()), WIDTH, HEIGHT);
  return new File([pdf], pdfName(inv.number), { type: 'application/pdf' });
}
