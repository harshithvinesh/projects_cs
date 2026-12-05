// Summer sky clock (spec: docs/superpowers/specs/2026-12-05-summer-sky-design.md).
// Pure functions, India time (Asia/Kolkata, UTC+5:30, no daylight saving) whatever the device's zone.

const IST_OFFSET_MIN = 330;
const SUNRISE = 6 * 60; // 06:00
const EVENING = 16 * 60 + 30; // 16:30
const SUNSET = 18 * 60 + 30; // 18:30
const DAY_LEN = SUNSET - SUNRISE; // 750 min; the peak lands at 12:15
const NIGHT_LEN = 1440 - DAY_LEN; // 690 min
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const SYNODIC_MS = 29.530588 * 86400000;

/** Minutes since midnight in India, with seconds as a fraction. */
function istMinutes(date) {
  const ms = date.getTime() + IST_OFFSET_MIN * 60000;
  return (((ms % 86400000) + 86400000) % 86400000) / 60000;
}

/** 0 = new moon, 0.5 = full, always in [0, 1). */
export function moonPhaseAt(date) {
  const p = ((date.getTime() - NEW_MOON) / SYNODIC_MS) % 1;
  return p < 0 ? p + 1 : p;
}

/**
 * Where the sun or moon is at `date`.
 * x: 0–1 across the arc (left → right); y: 0–1 height (0 = horizon); dim: 0–1 through the evening.
 */
export function skyAt(date) {
  const m = istMinutes(date);
  const moonPhase = moonPhaseAt(date);
  if (m >= SUNRISE && m < SUNSET) {
    const x = (m - SUNRISE) / DAY_LEN;
    const evening = m >= EVENING;
    return {
      body: 'sun',
      phase: evening ? 'evening' : 'day',
      x,
      y: Math.sin(Math.PI * x),
      dim: evening ? (m - EVENING) / (SUNSET - EVENING) : 0,
      moonPhase,
    };
  }
  const x = (((m - SUNSET) % 1440) + 1440) % 1440 / NIGHT_LEN;
  return { body: 'moon', phase: 'night', x, y: Math.sin(Math.PI * x), dim: 0, moonPhase };
}

/** Which glints the Edit layout water shows: only on Sunny with effects on and motion allowed. */
export function glintsFor({ mood, effects, reducedMotion, date }) {
  if (mood !== 'SUNNY' || !effects || reducedMotion) return null;
  return skyAt(date).body;
}

/**
 * Whether the Edit layout water gets rain drops: only on Rainy while its sky is raining (the rain or
 * storm step), with effects on and motion allowed.
 */
export function rainOnWater({ mood, effects, reducedMotion, step }) {
  return mood === 'RAINY' && (step === 'rain' || step === 'storm') && Boolean(effects) && !reducedMotion;
}

/**
 * The Sunny sky's two ink clouds: a quarter and three quarters of the way across the free area, tops
 * at 45% of the sky's height, each min(body × 1.6, room / 3) wide. None when that is under 28 px.
 */
export function summerClouds(area) {
  if (!area) return [];
  const room = Math.max(0, area.right - area.left);
  const size = Math.min(area.body * 1.6, room / 3);
  if (size < 28) return [];
  const top = Math.round(area.height * 0.45);
  return [
    { key: 'a', left: Math.round(area.left + room * 0.25 - size / 2), top, size: Math.round(size), seed: 5 },
    { key: 'b', left: Math.round(area.left + room * 0.75 - size / 2), top, size: Math.round(size), seed: 13 },
  ];
}
