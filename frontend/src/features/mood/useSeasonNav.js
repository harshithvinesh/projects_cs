// Season page transitions (F30): clicking a nav item plays the mood's sweep before the page changes, and
// the top bar's tab marker slides to the new tab with its own small extra. Effects off or reduced motion:
// plain navigation, no sweep. Demo: docs/design/mood-demos/season-transitions.html.
import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useMood } from '../../app/useMood';
import { moodAttr } from '../../lib/moods';
import { runPageWipe, tabFx } from '../../lib/pageWipe';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const isActive = (pathname, to, end) => (end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`));

/** Slides the top bar's marker to a clicked top-bar link straight away, as the sweep starts. */
function slidePill(link) {
  if (!link.classList.contains('topbar__link')) return;
  const pill = link.parentElement?.querySelector('.topbar__pill');
  if (!pill) return;
  pill.style.left = `${link.offsetLeft}px`;
  pill.style.width = `${link.offsetWidth}px`;
}

/** The mood key the sweeps and the marker use: rainy, sunny, spring, autumn, winter, night or classic. */
export function useSeasonKey() {
  const { mood } = useMood();
  return moodAttr(mood) ?? 'classic';
}

/** onClick for a nav link: (event, to, end) => void. */
export function useSeasonNav() {
  const { effects } = useMood();
  const key = useSeasonKey();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (e, to, end) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!effects || reducedMotion() || isActive(pathname, to, end)) return;
    e.preventDefault();
    slidePill(e.currentTarget);
    const top = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
    const tabbar = document.querySelector('.tabbar');
    const tabTop = tabbar && tabbar.offsetParent ? tabbar.getBoundingClientRect().top : window.innerHeight;
    const r = e.currentTarget.getBoundingClientRect();
    const area = { left: 0, top, width: window.innerWidth, height: Math.max(0, tabTop - top) };
    runPageWipe(key, { area, origin: { x: r.left + r.width / 2, y: r.top + r.height / 2 } }, () => navigate(to)).then(
      (ran) => !ran && navigate(to),
      () => navigate(to),
    );
  };
}

/** Keeps the top bar's marker (pill) under the active link and plays the tab extra when it moves. */
export function useTabMarker(navRef, pillRef, decoRef) {
  const { pathname } = useLocation();
  const { effects } = useMood();
  const key = useSeasonKey();
  const prev = useRef(null);
  useLayoutEffect(() => {
    const nav = navRef.current, pill = pillRef.current;
    if (!nav || !pill) return undefined;
    const place = (animate) => {
      const a = nav.querySelector('.topbar__link.active');
      pill.style.opacity = a ? '1' : '0';
      if (!a) return a;
      if (!animate) pill.style.transition = 'none';
      pill.style.left = `${a.offsetLeft}px`;
      pill.style.width = `${a.offsetWidth}px`;
      if (!animate) {
        void pill.offsetWidth;
        pill.style.transition = '';
      }
      return a;
    };
    const now = place(prev.current !== null);
    if (effects && !reducedMotion() && prev.current && now && prev.current !== now) {
      tabFx(key, decoRef.current, prev.current, now);
      pill.classList.remove('is-moving');
      void pill.offsetWidth;
      pill.classList.add('is-moving');
    }
    prev.current = now;
    // A ResizeObserver fires once right after observe(): skip that call, or it cancels the slide.
    let first = true;
    const ro = new ResizeObserver(() => {
      if (first) first = false;
      else place(false);
    });
    ro.observe(nav);
    return () => ro.disconnect();
  }, [pathname, key, effects, navRef, pillRef, decoRef]);
}
