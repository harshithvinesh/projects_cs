const TZ = 'Asia/Kolkata';

const day = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: 'numeric', month: 'short' });
const dayYear = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
const monthYear = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, month: 'long', year: 'numeric' });
const hour = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, hour: 'numeric', hour12: false });

// "18 Nov" this year, "18 Nov 2025" otherwise
export function formatDay(iso) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return (sameYear ? day : dayYear).format(d);
}

export function formatMonthYear(date = new Date()) {
  return monthYear.format(date);
}

// "2026-12" → "Dec"
export function shortMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' });
}

export function greeting(date = new Date()) {
  const h = Number(hour.format(date));
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const istParts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: 'numeric' });

// The instant an IST calendar month starts (month is 1-based and may overflow).
function istMonthStart(year, month) {
  return new Date(Date.UTC(year, month - 1, 1) - IST_OFFSET_MS);
}

function currentIstYearMonth(now = new Date()) {
  const parts = Object.fromEntries(istParts.formatToParts(now).map((p) => [p.type, p.value]));
  return { y: Number(parts.year), m: Number(parts.month) };
}

// Indian financial year (April–March) that a "2026-12" month key or a date belongs to: 2026 → "FY 2026–27".
export function fyStartYear(y, m) {
  return m >= 4 ? y : y - 1;
}
export function fyLabel(startYear, short = false) {
  const end = String((startYear + 1) % 100).padStart(2, '0');
  return short ? `FY${String(startYear % 100).padStart(2, '0')}–${end}` : `FY ${startYear}–${end}`;
}

// Dashboard periods (PRD F5, F14). Returns { from, to } ISO strings for the API, or {} for its default
// (the current IST month), plus labels for the UI.
export function periodRange(period, now = new Date()) {
  const { y, m } = currentIstYearMonth(now);
  if (period === 'last') {
    const from = istMonthStart(y, m - 1);
    return { params: { from: from.toISOString(), to: istMonthStart(y, m).toISOString() }, label: formatMonthYear(from), vs: 'from the month before' };
  }
  if (period === 'fy') {
    const start = fyStartYear(y, m);
    return {
      params: { from: istMonthStart(start, 4).toISOString(), to: istMonthStart(start + 1, 4).toISOString() },
      label: fyLabel(start),
      vs: 'vs last FY',
    };
  }
  return { params: {}, label: formatMonthYear(now), vs: 'from last month' };
}

// Explicit { from, to } ISO bounds for a period, including the current month (which periodRange leaves to the API).
export function periodBounds(period, now = new Date()) {
  const { params } = periodRange(period, now);
  if (params.from) return params;
  const { y, m } = currentIstYearMonth(now);
  return { from: istMonthStart(y, m).toISOString(), to: istMonthStart(y, m + 1).toISOString() };
}

// The same IST range one year earlier (for an FY, the previous FY). Shifted on IST wall-clock dates,
// so a range starting 1 Mar 2028 maps to 1 Mar 2027 even across 29 Feb.
export function yearEarlier({ from, to }) {
  const shift = (iso) => {
    const d = new Date(new Date(iso).getTime() + IST_OFFSET_MS);
    d.setUTCFullYear(d.getUTCFullYear() - 1);
    return new Date(d.getTime() - IST_OFFSET_MS).toISOString();
  };
  return { from: shift(from), to: shift(to) };
}

// "2026-12" → "December 2026"
export function monthKeyLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return monthYear.format(new Date(Date.UTC(y, m - 1, 15)));
}

const weekdayFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' });
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Weekday (0 = Monday) and hour (0–23) of an instant, in IST.
export function istWeekdayHour(iso) {
  const d = new Date(iso);
  return { weekday: WEEKDAYS.indexOf(weekdayFmt.format(d)), hour: Number(hour.format(d)) % 24 };
}

// Whole IST calendar days from today to `iso`: 0 = today, 2 = in two days, −3 = three days ago.
export function daysUntil(iso, now = new Date()) {
  const key = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
  return Math.round((Date.parse(key(new Date(iso))) - Date.parse(key(now))) / (24 * 60 * 60 * 1000));
}

// "Today", "Tomorrow", "In 3 days", "2 days late"
export function dueLabel(iso) {
  const d = daysUntil(iso);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d > 1) return `In ${d} days`;
  return `${-d} day${d === -1 ? '' : 's'} late`;
}

// Whole days between an instant and now (0 = today or in the future).
export function daysAgo(iso, now = new Date()) {
  return Math.max(0, Math.floor((now - new Date(iso)) / (24 * 60 * 60 * 1000)));
}

const dayLong = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const dayKeyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });

// "2026-12-02" (IST calendar day) and "Wed, 2 Dec 2026" for list group headings.
export const istDayKey = (iso) => dayKeyFmt.format(new Date(iso));
export const formatDayLong = (iso) => dayLong.format(new Date(iso));

// Value for <input type="date"> in IST, e.g. "2026-12-02"
export function todayInputValue() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
}

// "2026-12-02" from a date input → ISO instant. Today means "now" (so it sorts first);
// any other day is stored at noon IST, safely inside that day.
export function dateInputToIso(value) {
  if (value === todayInputValue()) return new Date().toISOString();
  return new Date(`${value}T12:00:00+05:30`).toISOString();
}
