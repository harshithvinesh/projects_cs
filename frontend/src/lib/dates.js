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
