import { useEffect, useRef } from 'react';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Adds `is-in` to the element the first time it scrolls into view (CSS does the animating),
// then calls onEnter(el). With reduced motion it is shown straight away.
export function useReveal(onEnter, threshold = 0.3) {
  const ref = useRef(null);
  const callback = useRef(onEnter);
  useEffect(() => {
    callback.current = onEnter;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const show = () => {
      el.classList.add('is-in');
      callback.current?.(el);
    };
    if (!('IntersectionObserver' in window) || prefersReducedMotion()) {
      show();
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          show();
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return ref;
}

// Writes --p (0 → 1) on the element as it scrolls through the viewport. Used by tall "sticky" sections.
export function useScrollProgress() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (prefersReducedMotion()) {
      el.style.setProperty('--p', '1');
      return undefined;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
      el.style.setProperty('--p', p.toFixed(4));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);
  return ref;
}
