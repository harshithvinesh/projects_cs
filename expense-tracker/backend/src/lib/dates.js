// All "day / month" maths happens in India Standard Time (UTC+05:30, no DST).
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

// Shift a real instant so its UTC fields read as IST wall-clock values.
function toIstFields(date) {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth(), day: shifted.getUTCDate() };
}

// The real instant when an IST calendar month starts (month may overflow, e.g. 12 → next Jan).
function istMonthStart(year, month) {
  return new Date(Date.UTC(year, month, 1) - IST_OFFSET_MS);
}

function istDayStart(year, month, day) {
  return new Date(Date.UTC(year, month, day) - IST_OFFSET_MS);
}

// "2026-12" for the IST month containing `date`.
function istMonthKey(date) {
  const { year, month } = toIstFields(date);
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

// "2026-12-02" for the IST day containing `date`.
function istDayKey(date) {
  const { year, month, day } = toIstFields(date);
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// Current IST month as [from, to) — the dashboard default.
function currentIstMonth(now = new Date()) {
  const { year, month } = toIstFields(now);
  return { from: istMonthStart(year, month), to: istMonthStart(year, month + 1) };
}

// The equally long period right before [from, to).
function previousPeriod(from, to) {
  const length = to.getTime() - from.getTime();
  return { from: new Date(from.getTime() - length), to: new Date(from) };
}

// The same IST date and time one month (or `months`) later. The day is clamped to the month's length,
// so 31 Jan → 28/29 Feb and 31 Mar → 30 Apr (used to roll repeating bills forward).
function addIstMonth(date, months = 1) {
  const s = new Date(date.getTime() + IST_OFFSET_MS);
  const year = s.getUTCFullYear();
  const month = s.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(s.getUTCDate(), lastDay);
  const ms = Date.UTC(year, month, day, s.getUTCHours(), s.getUTCMinutes(), s.getUTCSeconds(), s.getUTCMilliseconds());
  return new Date(ms - IST_OFFSET_MS);
}

// "2026-12-02 14:05" in IST, for exports people read in a spreadsheet.
function istDateTime(date) {
  if (!date) return '';
  const s = new Date(date.getTime() + IST_OFFSET_MS);
  const hh = String(s.getUTCHours()).padStart(2, '0');
  const mm = String(s.getUTCMinutes()).padStart(2, '0');
  return `${istDayKey(date)} ${hh}:${mm}`;
}

// Indian financial year (April–March): the April start year containing `now` in IST.
function currentFyStart(now = new Date()) {
  const { year, month } = toIstFields(now);
  return month >= 3 ? year : year - 1;
}

// FY `fy` as [from, to); compareTo ends at the month after `now` for the current FY (so it can be compared
// with the same months a year earlier), else `to`. monthsIn counts April up to and including that month.
function yearRange(fy, now = new Date()) {
  const from = istMonthStart(fy, 3);
  const to = istMonthStart(fy + 1, 3);
  if (fy !== currentFyStart(now)) return { from, to, compareTo: to, monthsIn: 12 };
  const { year, month } = toIstFields(now);
  const monthsIn = (year - fy) * 12 + month - 3 + 1;
  return { from, to, compareTo: istMonthStart(year, month + 1), monthsIn };
}

module.exports = {
  IST_OFFSET_MS,
  currentFyStart,
  yearRange,
  istDateTime,
  addIstMonth,
  toIstFields,
  istMonthStart,
  istDayStart,
  istMonthKey,
  istDayKey,
  currentIstMonth,
  previousPeriod,
};
