// Classic window (spec: docs/superpowers/specs/2026-12-05-classic-window-design.md). Pure, so it can be
// checked in Node. Turns the three existing gauges into what the window shows: the light outside from
// the Summer sky's clock (skyAt), the weather from the Rainy sky's step, the plant from the Spring
// sky's stage (bloomFor).

export const VIEW = { w: 360, h: 250 };
export const MIN_W = 150;
// The glass, inside the frame (viewBox units).
export const GLASS = { x0: 116, x1: 322, y0: 26, y1: 196 };
const HORIZON = 156; // just above the rooftops
export const PLANT_LEAVES = 7;
export const PLANT_FLOWERS = 3;

const STEPS = ['sun', 'cloud', 'rain', 'storm'];

/** The window's box: right-aligned in the free area, as big as fits its width and height. */
export function windowBox(area) {
  if (!area) return null;
  const width = Math.min(area.right - area.left, (area.height * VIEW.w) / VIEW.h);
  if (width < MIN_W) return null;
  return { left: Math.round(area.right - width), top: 0, width: Math.round(width), height: Math.round((width * VIEW.h) / VIEW.w) };
}

/** Where the sun or moon sits in the glass: x across, y above the horizon. */
function bodyAt(sky) {
  const span = GLASS.x1 - GLASS.x0 - 85; // ends just left of the plant, so the low evening sun stays in view
  const x = GLASS.x0 + 25 + sky.x * span;
  const y = HORIZON - 14 - sky.y * 100;
  const scale = sky.body === 'sun' ? 1 - 0.25 * sky.dim : 1;
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, scale: Math.round(scale * 1000) / 1000 };
}

/** The plant from a Spring bloom: same stages, 7 leaves and up to 3 flowers. */
export function plantFor(bloom) {
  const stage = bloom?.stage ?? 'buds';
  if (stage === 'bare') return { stage, leaves: 0, buds: 0, flowers: 0, falling: false };
  if (stage === 'buds') return { stage, leaves: Math.min(5, Math.max(2, bloom?.leaves ?? 2)), buds: 1, flowers: 0, falling: false };
  if (stage === 'opening') {
    // 1–10 blossoms open on the Spring branch → 1–3 flowers here
    const flowers = Math.min(PLANT_FLOWERS, Math.max(1, Math.ceil(((bloom.open ?? 1) * PLANT_FLOWERS) / 10)));
    return { stage, leaves: PLANT_LEAVES, buds: PLANT_FLOWERS - flowers, flowers, falling: false };
  }
  return { stage: 'full', leaves: PLANT_LEAVES, buds: 0, flowers: PLANT_FLOWERS, falling: true };
}

/**
 * Everything the window shows. `sky` from skyAt(now), `step` from useWeather() (null while loading),
 * `bloom` from bloomFor(summary) (null while loading).
 */
export function windowScene({ sky, step, bloom }) {
  return {
    light: sky.phase, // 'day' | 'evening' | 'night'
    body: sky.body, // 'sun' | 'moon'
    at: bodyAt(sky),
    moonPhase: sky.moonPhase,
    weather: STEPS.includes(step) ? step : 'sun',
    plant: plantFor(bloom),
  };
}
