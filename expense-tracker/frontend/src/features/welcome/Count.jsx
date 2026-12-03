import { prefersReducedMotion, useReveal } from './useScrollFx';

// Counts up from 0 when it scrolls into view. `infinity` spins up to 999 and lands on ∞.
export default function Count({ to = 0, prefix = '', suffix = '', infinity = false, duration = 1400, className = '' }) {
  const final = infinity ? '∞' : `${prefix}${to.toLocaleString('en-IN')}${suffix}`;
  const ref = useReveal((el) => {
    if (prefersReducedMotion()) {
      el.textContent = final;
      return;
    }
    const target = infinity ? 999 : to;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = t < 1 ? `${prefix}${Math.round(target * eased).toLocaleString('en-IN')}${infinity ? '' : suffix}` : final;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, 0.5);

  return (
    <span ref={ref} className={`count num ${className}`} aria-label={final}>
      {prefix}0{infinity ? '' : suffix}
    </span>
  );
}
