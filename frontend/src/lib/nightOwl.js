// Night owl sky (spec: docs/superpowers/specs/2026-12-06-night-owl-design.md). Pure, so it can be checked
// in Node. Late-night buys (22:00 to 04:00 India time, last 30 days) become moths round the owl's lantern,
// and the owl reacts to how many there are. The light comes from the Summer sky's clock (skyAt).

export const VIEW = { w: 360, h: 250 };
export const MIN_W = 150;
export const MAX_MOTHS = 6;

const IST_MS = 330 * 60000;
const HOUR = 3600000;
const DAY = 24 * HOUR;
const WINDOW_DAYS = 30;
const LATE_FROM = 22; // 22:00
const LATE_TO = 4; // up to 04:00

const istHour = (ms) => Math.floor((((ms + IST_MS) % DAY) + DAY) % DAY / HOUR);
const lateHour = (h) => h >= LATE_FROM || h < LATE_TO;

/** True when an instant falls between 22:00 and 04:00 India time. */
export function isLateNight(iso) {
  return lateHour(istHour(new Date(iso).getTime()));
}

/** Start of "tonight" (the latest 22:00 India time) while it is late at `now`, else null. */
function tonightFrom(nowMs) {
  const h = istHour(nowMs);
  if (!lateHour(h)) return null;
  const istDayStart = Math.floor((nowMs + IST_MS) / DAY) * DAY - IST_MS;
  return istDayStart + LATE_FROM * HOUR - (h < LATE_TO ? DAY : 0);
}

/** The owl's mood from the count: calm, watching, wide-eyed, puffed up. */
function watchFor(count) {
  if (count === 0) return 'content';
  if (count <= 2) return 'watching';
  if (count <= 5) return 'wide';
  return 'puffed';
}

/**
 * From expense rows ({ date }), the late-night buys in the last 30 days up to `now`, the moths drawn
 * (at most six), the owl's watch and whether something was bought tonight.
 */
export function nightWatch(rows, now = new Date()) {
  const nowMs = now.getTime();
  const since = nowMs - WINDOW_DAYS * DAY;
  const tonight = tonightFrom(nowMs);
  let count = 0;
  let boughtTonight = false;
  for (const r of rows || []) {
    const t = new Date(r.date).getTime();
    if (t > nowMs || t < since || !lateHour(istHour(t))) continue;
    count += 1;
    if (tonight !== null && t >= tonight) boughtTonight = true;
  }
  return { count, moths: Math.min(count, MAX_MOTHS), watch: watchFor(count), tonight: boughtTonight };
}

/** What the drawing shows: night or day, the owl, the moths and the hoo. No data yet reads as calm. */
export function owlScene({ sky, watch }) {
  const light = sky.phase === 'night' ? 'night' : 'day';
  return {
    light,
    watch: watch?.watch ?? 'content',
    moths: watch?.moths ?? 0,
    hoo: light === 'night' && Boolean(watch?.tonight),
    moonPhase: sky.moonPhase,
  };
}

/** The drawing's box: right-aligned in the free area, as big as fits its width and height. */
export function owlBox(area) {
  if (!area) return null;
  const width = Math.min(area.right - area.left, (area.height * VIEW.w) / VIEW.h);
  if (width < MIN_W) return null;
  return { left: Math.round(area.right - width), top: 0, width: Math.round(width), height: Math.round((width * VIEW.h) / VIEW.w) };
}
