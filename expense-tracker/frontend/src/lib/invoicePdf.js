// The invoice's payment link, its WhatsApp message, and a one-page PDF around a picture of the page (F20).
import { formatDay } from './dates.js';
import { formatINR } from './money.js';

/** ₹4,500.50, not the app's shorter ₹4,500.5 */
export const invoiceINR = (paise) => formatINR(paise).replace(/\.\d$/, '$&0');

/** Opens any UPI app with the payee and amount filled in. The UPI ID is checked by the server, so it goes in as is. */
export function upiLink({ upiId, fromName, payPaise, number }) {
  const q = encodeURIComponent;
  return `upi://pay?pa=${upiId}&pn=${q(fromName)}&am=${(payPaise / 100).toFixed(2)}&cu=INR&tn=${q(`Invoice ${number}`)}`;
}

export const pdfName = (number) => `Invoice-${number.replace('/', '-')}.pdf`;

/** Names the UPI ID too: someone reading this on their only phone can't scan its screen. */
export function invoiceMessage({ clientName, lines, payPaise, dueAt, upiId }) {
  const n = lines.length;
  return `Hi ${clientName.split(' ')[0]}, here’s my invoice for ${n} session${n === 1 ? '' : 's'}: ${invoiceINR(payPaise)}, to pay by ${formatDay(dueAt)}. Scan the QR code in the PDF, or pay to ${upiId}. Thank you!`;
}

/** An A4 PDF showing one JPEG edge to edge. shortcut: the text can't be selected, use a PDF package if that's ever needed. */
export function jpegToPdf(jpeg, width, height) {
  const place = 'q 595.28 0 0 841.89 0 0 cm /Page Do Q';
  const objects = [
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
    ['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Page 4 0 R >> >> /Contents 5 0 R >>'],
    [
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      jpeg,
      '\nendstream',
    ],
    [`<< /Length ${place.length} >>\nstream\n${place}\nendstream`],
  ];
  const parts = [];
  let size = 0;
  const add = (part) => {
    const bytes = typeof part === 'string' ? new TextEncoder().encode(part) : part;
    parts.push(bytes);
    size += bytes.length;
  };
  add('%PDF-1.4\n');
  const offsets = objects.map((body, i) => {
    const at = size;
    [`${i + 1} 0 obj\n`, ...body, '\nendobj\n'].forEach(add);
    return at;
  });
  const index = size;
  add(`xref\n0 6\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`);
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${index}\n%%EOF\n`);

  const pdf = new Uint8Array(size);
  let at = 0;
  for (const bytes of parts) {
    pdf.set(bytes, at);
    at += bytes.length;
  }
  return pdf;
}
