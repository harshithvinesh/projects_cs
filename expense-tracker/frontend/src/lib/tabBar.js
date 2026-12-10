// Phone tab bar: small while scrolling down, full again when scrolling up or near the top.
const TOP = 48; // px from the top where the bar is always full
const TURN = 24; // px of travel in one direction before it changes, so small wobbles don't flip it

/** `anchor` is the furthest point reached since the last change; the next change is measured from it. */
export function scrollStep({ anchor, compact }, y) {
  if (y <= TOP) return { anchor: Math.max(0, y), compact: false };
  if (compact) return y < anchor - TURN ? { anchor: y, compact: false } : { anchor: Math.max(anchor, y), compact };
  return y > anchor + TURN ? { anchor: y, compact: true } : { anchor: Math.min(anchor, y), compact };
}
