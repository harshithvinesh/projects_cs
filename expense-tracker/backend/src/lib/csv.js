// CSV for spreadsheets (RFC 4180): quoted when needed, CRLF line ends, UTF-8 BOM so Excel shows ₹.

// A cell starting with = + - @ (or a tab/CR) runs as a formula in Excel/Sheets ("CSV injection"),
// so text cells like that get a leading apostrophe. Numbers are left as numbers.
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  let text = String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// columns: [{ header, value: (row) => any }]
function toCsv(columns, rows) {
  const lines = [columns.map((c) => cell(c.header)).join(',')];
  for (const row of rows) lines.push(columns.map((c) => cell(c.value(row))).join(','));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

// "1234.50" from 123450 paise; plain digits so spreadsheets read it as a number.
const rupees = (paise) => (paise === null || paise === undefined ? '' : (paise / 100).toFixed(2));

module.exports = { toCsv, rupees };
