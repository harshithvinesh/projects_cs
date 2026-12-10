export const INK = '#0a0a0a';
export const PAPER = '#f1f0ec';
export const WATER = '#6da0d6';

// Phones, upright or sideways
export const isSmall = ({ W, H }) => W < 600 || H < 480;

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const seg = (t, from, to) => clamp((t - from) / (to - from)); // 0 → 1 while t goes from → to
export const mix = (a, b, t) => a + (b - a) * t;
export const inOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
