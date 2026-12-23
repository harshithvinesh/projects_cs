// Loan maths (F32), all in paise. The same rules are in frontend/src/lib/loan.js: change both.

// What the interest rate makes the EMI, to the nearest rupee like banks do.
function emiFor(amountPaise, rateBp, months) {
  const r = rateBp / 120000;
  return Math.round((r ? (amountPaise * r) / (1 - (1 + r) ** -months) : amountPaise / months) / 100) * 100;
}

// One row per EMI: { pay, interest, left }. The last one settles whatever is left.
function schedule({ amountPaise, rateBp, months, emiPaise }) {
  const rows = [];
  let left = amountPaise;
  for (let i = 0; left > 0 && i < months; i += 1) {
    const interest = Math.round((left * rateBp) / 120000);
    const pay = i === months - 1 ? left + interest : Math.min(left + interest, emiPaise);
    left += interest - pay;
    rows.push({ pay, interest, left });
  }
  return rows;
}

module.exports = { emiFor, schedule };
