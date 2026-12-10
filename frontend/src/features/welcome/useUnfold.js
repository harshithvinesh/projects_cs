import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from './useScrollFx';
import { foldStates } from './folds';

// Opens each .fold as it scrolls up the screen. Layout never changes: a row is only moved up by
// whatever is still folded above it. With reduced motion every page is simply open.
export function useUnfold() {
  const ref = useRef(null);
  useEffect(() => {
    const section = ref.current;
    if (prefersReducedMotion()) return undefined;
    const end = section.querySelector('.folds__end');
    const rows = [...section.querySelectorAll('.fold')].map((el) => ({
      el,
      paper: el.querySelector('.fold__paper'),
      top: el.querySelector('.fold__half--top'),
      bottom: el.querySelector('.fold__half--bottom'),
    }));

    const update = () => {
      const screen = document.documentElement.clientHeight;
      const { top, bottom } = section.getBoundingClientRect();
      if (top > screen * 1.5 || bottom < -screen) return;
      const boxes = rows.map(({ el, paper }) => ({ top: top + el.offsetTop, height: paper.offsetHeight }));
      const { states, folded } = foldStates(boxes, screen);
      rows.forEach(({ el, paper, top: upper, bottom: lower }, i) => {
        const { open, angle, up } = states[i];
        const { height } = boxes[i];
        el.style.transform = up ? `translateY(${-up}px)` : '';
        paper.classList.toggle('is-flat', open === 1);
        paper.style.visibility = open ? '' : 'hidden';
        paper.style.perspectiveOrigin = `50% ${(height * open) / 2}px`;
        paper.style.setProperty('--open', open);
        upper.style.transform = open === 1 ? '' : `rotateX(${-angle}deg)`;
        lower.style.transform = open === 1 ? '' : `translateY(${-height * (1 - open)}px) rotateX(${angle}deg)`;
      });
      end.style.transform = folded ? `translateY(${-folded}px)` : '';
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return ref;
}
