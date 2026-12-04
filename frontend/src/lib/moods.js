// Mood themes (F30): one tint and one short effect per mood.
// Classic has neither and looks exactly like the plain Lab notebook style.

const DARK_TEXT = '#0a0a0a';
const LIGHT_TEXT = '#ffffff';

const tinted = (id, name, line, tintDark, tintLight, effect) => ({
  id,
  attr: id.toLowerCase(),
  name,
  line,
  tintDark,
  tintLight,
  textDark: DARK_TEXT,
  textLight: LIGHT_TEXT,
  effect,
});

export const MOODS = [
  tinted('RAINY', 'Rainy', 'I love the monsoon and a quiet evening.', '#6da0d6', '#2f6fae', 'rain'),
  tinted('SUNNY', 'Sunny', 'Bright, warm, always on the go.', '#f3b341', '#9a6400', 'sun'),
  tinted('SPRING', 'Spring', 'Fresh starts and new plans.', '#9bd77e', '#3f7d2a', 'petals'),
  tinted('AUTUMN', 'Autumn', 'Calm, steady, a little nostalgic.', '#e98a4f', '#b5501b', 'leaves'),
  tinted('WINTER', 'Winter', 'Cool-headed and careful.', '#b9d8ee', '#3b7ba2', 'snow'),
  tinted('NIGHT', 'Night owl', 'I do my best thinking late.', '#c3b8ff', '#5b4bc4', 'stars'),
  {
    id: 'CLASSIC',
    attr: null,
    name: 'Classic',
    line: 'Just the numbers, please.',
    tintDark: null,
    tintLight: null,
    textDark: null,
    textLight: null,
    effect: null,
  },
];

const BY_ID = Object.fromEntries(MOODS.map((m) => [m.id, m]));

export const moodById = (id) => BY_ID[id] ?? BY_ID.CLASSIC;

/** Value for <html data-mood>, or null for Classic and unknown ids. */
export const moodAttr = (id) => BY_ID[id]?.attr ?? null;

const channel = (c) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
