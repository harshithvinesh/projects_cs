import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { toCsv, rupees } = require('./csv.js');

const cols = [
  { header: 'name', value: (r) => r.name },
  { header: 'amount', value: (r) => r.amount },
];

describe('toCsv', () => {
  it('starts with a BOM, uses CRLF and quotes commas, quotes and newlines', () => {
    const csv = toCsv(cols, [{ name: 'Rent, Dec', amount: 1 }, { name: 'say "hi"\nok', amount: 2 }]);
    expect(csv.startsWith('﻿name,amount\r\n')).toBe(true);
    expect(csv).toContain('"Rent, Dec",1\r\n');
    expect(csv).toContain('"say ""hi""\nok",2\r\n');
  });

  it('neutralises spreadsheet formulas in text but keeps negative numbers', () => {
    const csv = toCsv(cols, [{ name: '=HYPERLINK("x")', amount: -5 }, { name: '@SUM(A1)', amount: null }]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")",-5`);
    expect(csv).toContain("'@SUM(A1),\r\n");
  });

  it('formats paise as rupees with two decimals', () => {
    expect(rupees(123450)).toBe('1234.50');
    expect(rupees(5)).toBe('0.05');
    expect(rupees(null)).toBe('');
  });
});
