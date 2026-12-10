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
