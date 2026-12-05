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

// The Sunny sky's fixed scene, as shares of the free area (the owner's drawing, Dec 2026).
const SUN_AT = [0.525, 0.42];
const CLOUDS = [
  { key: 'front', across: 0.45, scale: 1, seed: 5 }, // in front of the sun's lower left
  { key: 'right', across: 0.71, scale: 0.65, seed: 13 }, // smaller, to its right
];
const CLOUD_MID = 0.7; // cloud boxes centred this far down
const CLOUD_H = 0.56; // cloud box height ÷ width (inkCloud's 200 × 112 box)
// Birds beside the sun: [offset across, offset down (× body), size (× body), flap delay in s].
const BIRDS = [
  ['a', -1, -0.25, 0.3, 0],
  ['b', -0.78, 0, 0.24, -0.35],
  ['c', -0.62, -0.38, 0.27, -0.7],
];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));

/**
 * The Sunny sky laid out in the free area: the sun (or moon) stays at one spot, centred at
 * (sun.x, sun.y) with a `size` px box kept inside the area; a cloud in front of its lower left and a
 * smaller one to its right, each min(body × 0.95, room / 4) wide (none under 28 px); three birds
 * beside the sun that only flap (none under 10 px). Null until the area is measured.
 */
export function summerScene(area) {
  if (!area) return null;
  const room = Math.max(0, area.right - area.left);
  const half = area.body / 2;
  const sun = {
    x: Math.round(clamp(area.left + room * SUN_AT[0], area.left + half, area.right - half)),
    y: Math.round(Math.max(half, Math.min(area.height * SUN_AT[1], area.height - half))),
    size: Math.round(area.body),
  };
  const cloudPx = Math.min(area.body * 0.95, room / 4);
  const clouds =
    cloudPx < 28
      ? []
      : CLOUDS.map(({ key, across, scale, seed }) => {
          const size = cloudPx * scale;
          return {
            key,
            seed,
            left: Math.round(area.left + room * across - size / 2),
            top: Math.round(area.height * CLOUD_MID - (size * CLOUD_H) / 2),
            size: Math.round(size),
          };
        });
  const birds =
    area.body * 0.24 < 10
      ? []
      : BIRDS.map(([key, dx, dy, k, delay]) => ({
          key,
          x: Math.round(sun.x + dx * area.body),
          y: Math.round(sun.y + dy * area.body),
          size: Math.round(area.body * k),
          delay,
        }));
  return { sun, clouds, birds };
}
