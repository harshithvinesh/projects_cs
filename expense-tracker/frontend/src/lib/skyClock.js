// The summer sky's clock: real time, except in development where `?skyAt=<ISO time>` starts it at that
// moment and keeps it running from there (to check evening, night and the 18:30 change by hand).
const offset = (() => {
  if (!import.meta.env.DEV) return 0;
  const at = Date.parse(new URLSearchParams(window.location.search).get('skyAt') || '');
  return Number.isNaN(at) ? 0 : at - Date.now();
})();

export function skyNow() {
  return new Date(Date.now() + offset);
}
