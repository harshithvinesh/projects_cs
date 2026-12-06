// The CSS zoom an element is drawn at (1.25 on wide screens, see AppShell.css; 1 elsewhere).
// getBoundingClientRect and pointer positions are in screen pixels, but sizes and positions set in
// CSS inside a zoomed element are multiplied by the zoom: divide screen pixels by this first.
export function cssZoom(el) {
  const w = el?.offsetWidth;
  if (!w) return 1;
  const z = el.getBoundingClientRect().width / w;
  return Number.isFinite(z) && z > 0 ? z : 1;
}
