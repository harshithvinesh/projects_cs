import { moodById } from './moods.js';
import { playMood } from './moodFx.js';

// When a weather effect may play (F30): never for Classic, with effects off or reduced motion,
// and at most once per gap so bulk actions play it once.
export function shouldPlay({ mood, effects, reducedMotion, lastAt, now, gapMs = 10000 }) {
  if (!effects || reducedMotion) return false;
  if (!moodById(mood).effect || moodById(mood).id !== mood) return false;
  return now - lastAt >= gapMs;
}

// The current account's choice, kept in step by MoodSync (src/app/useMood.js).
let prefs = { mood: 'CLASSIC', effects: true };
let lastAt = -Infinity;

export function setCelebratePrefs(next) {
  prefs = { ...prefs, ...next };
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Whether small save moments (the receipt, F30) may play: effects on and no reduced motion. */
export function effectsAllowed() {
  return prefs.effects && !reducedMotion();
}

/** Play the mood's effect after a create or mark-paid ('save', 2 s) or on app open ('open', 2.5 s). */
export function celebrate(kind = 'save') {
  const now = Date.now();
  if (!shouldPlay({ ...prefs, reducedMotion: reducedMotion(), lastAt, now })) return false;
  lastAt = now;
  playMood(moodById(prefs.mood).effect, kind === 'open' ? 2500 : 2000);
  return true;
}
