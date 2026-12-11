// Season page transitions (F30): clicking a nav item plays the mood's sweep before the page changes, and
// the top bar's tint marker moves to the new tab with its own small extra (NavIsland.jsx). Effects off or reduced motion:
// plain navigation, no sweep. Demo: docs/design/mood-demos/season-transitions.html.
import { useLocation, useNavigate } from 'react-router';
import { useMood } from '../../app/useMood';
import { moodAttr } from '../../lib/moods';
import { runPageWipe } from '../../lib/pageWipe';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const isActive = (pathname, to, end) => (end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`));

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
    // The logo row scrolls away; the floating bar stays above the sweep.
    const top = Math.max(0, document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0);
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
