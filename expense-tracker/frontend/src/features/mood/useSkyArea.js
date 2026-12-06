// The free space beside the Overview's welcome text, shared by the mood skies (summer and rainy
// sky specs): they draw only there, so nothing ever sits behind text.
import { useLayoutEffect, useState } from 'react';
import { useCurrentUser } from '../../app/useAuth';
import { cssZoom } from '../../lib/zoom';

// Right edge of the text inside `els`, relative to `left` (element boxes are full width; text isn't).
function textRight(els, left) {
  let right = 0;
  for (const el of els) {
    if (!el) continue;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) right = Math.max(right, r.right - left);
    }
    for (const chip of el.querySelectorAll('.chip')) right = Math.max(right, chip.getBoundingClientRect().right - left);
  }
  return right;
}

/**
 * Where the arc may go so it never sits behind text. Prefer the full height to the right of all the
 * welcome text; if a long name leaves no room there, use the strip above the name (crumb and
 * "Welcome back," rows) with a smaller body.
 */
function measureArea(head, bodyPx) {
  const box = head.getBoundingClientRect();
  const z = cssZoom(head); // screen pixels → the CSS pixels the skies are placed in
  const pad = 12;
  const name = head.querySelector('.ov-hello__name');
  const meta = head.querySelector('.ov-hello__meta');
  const top = [head.querySelector('.overview__crumb'), head.querySelector('.ov-hello > p')];
  const right = (box.width - 4) / z;
  const height = box.height / z;
  const fullLeft = textRight([...top, name, meta], box.left) / z + pad;
  if (right - fullLeft >= bodyPx * 2.2) {
    return { left: fullLeft, right, height, body: bodyPx };
  }
  const bandH = name ? (name.getBoundingClientRect().top - box.top) / z - 4 : height;
  // Smaller than the strip so the sun still rises and sets in it.
  const body = Math.max(28, Math.min(bodyPx, bandH * 0.6));
  return { left: textRight(top, box.left) / z + pad, right, height: bandH, body };
}

/**
 * Measures the free space for the sky element in `ref` (its parent is `.ov-head`) while `on`: on mount,
 * on resize, after fonts load, and whenever the text changes (name, the clients/sessions line once the
 * summary loads, the period in the crumb). The sky's CSS sets `--body-max`. Returns null until measured.
 */
export function useSkyArea(ref, on) {
  const { data: user } = useCurrentUser();
  const [area, setArea] = useState(null);
  const userName = user?.name;
  useLayoutEffect(() => {
    const el = ref.current;
    const head = el?.parentElement;
    if (!on || !head) return undefined;
    const measure = () => {
      const bodyPx = parseFloat(getComputedStyle(el).getPropertyValue('--body-max')) || 109;
      const next = measureArea(head, bodyPx);
      setArea((prev) =>
        prev && ['left', 'right', 'height', 'body'].every((k) => Math.round(prev[k]) === Math.round(next[k])) ? prev : next,
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(head);
    const mo = new MutationObserver(measure);
    mo.observe(head, { childList: true, characterData: true, subtree: true });
    document.fonts?.ready.then(measure);
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [ref, on, userName]);
  return area;
}

/** CSS variables for a measured area: first/last body centre, sky height and body size. */
export function skyAreaVars(area) {
  if (!area) return {};
  return {
    '--c0': `${Math.round(area.left + area.body / 2)}px`,
    '--c1': `${Math.round(Math.max(area.left + area.body / 2, area.right - area.body / 2))}px`,
    '--sky-h': `${Math.round(area.height)}px`,
    '--body': `${Math.round(area.body)}px`,
  };
}

/** True while the tab is hidden (to pause sky animations). */
export function useTabHidden() {
  const [hidden, setHidden] = useState(() => document.hidden);
  useLayoutEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return hidden;
}
