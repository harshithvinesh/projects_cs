import { useEffect, useState } from 'react';
import { scrollStep } from '../../lib/tabBar';

/** True while the page is scrolled down. Remembered per page, so every page opens with the full bar. */
export function useCompact(pathname) {
  const [compactOn, setCompactOn] = useState(null);
  useEffect(() => {
    let state = { anchor: window.scrollY, compact: false };
    const onScroll = () => {
      state = scrollStep(state, window.scrollY);
      setCompactOn(state.compact ? pathname : null);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);
  return compactOn === pathname;
}
