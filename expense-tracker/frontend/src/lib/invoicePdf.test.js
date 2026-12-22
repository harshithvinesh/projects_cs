import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { invoiceINR, invoiceMessage, jpegToPdf, upiLink } from './invoicePdf.js';

test('the UPI link carries the exact amount and escapes names', () => {
  const link = upiLink({ upiId: 'demo@example', fromName: 'A & B=C', payPaise: 1215050, number: '2026-27/001' });
  assert.equal(link, 'upi://pay?pa=demo@example&pn=A%20%26%20B%3DC&am=12150.50&cu=INR&tn=Invoice%202026-27%2F001');
});

test('the PDF index points at every object', () => {
  const pdf = Buffer.from(jpegToPdf(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 10, 20)).toString('latin1');
  const start = Number(/startxref\n(\d+)/.exec(pdf)[1]);
  assert.ok(pdf.startsWith('xref', start));
  const offsets = [...pdf.slice(start).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
  assert.equal(offsets.length, 5);
  offsets.forEach((at, i) => assert.ok(pdf.startsWith(`${i + 1} 0 obj`, at)));
});

test('the message says how many sessions, how much and by when', () => {
  const text = invoiceMessage({ clientName: 'Meera S.', lines: [{}], payPaise: 270000, dueAt: '2026-12-29T18:00:00Z', upiId: 'demo@example' });
  assert.match(text, /^Hi Meera, here’s my invoice for 1 session: ₹2,700, to pay by 29 Dec/);
  assert.match(text, /demo@example/);
});

test('amounts with paise always show two digits', () => {
  assert.deepEqual([450050, 105005, 300000].map(invoiceINR), ['₹4,500.50', '₹1,050.05', '₹3,000']);
});
