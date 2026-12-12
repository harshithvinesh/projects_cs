import { useCallback, useState } from 'react';
import { spillInk, wipeInk } from '../lib/inkSpill.js';
import '../components/ui/inkSpill.css';

// Per-device preferences, mirrored onto <html> so CSS can react (tokens.css, index.css).
// index.html applies the saved values before React loads, so there is no flash.
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // private mode / blocked storage: the preference just won't survive a reload
  }
}

export function useTheme() {
  const [theme, setTheme] = useState(() => (read('kym:theme') === 'light' ? 'light' : 'dark'));
  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      if (next === 'light') document.documentElement.dataset.theme = 'light';
      else delete document.documentElement.dataset.theme;
      write('kym:theme', next === 'light' ? 'light' : null);
      return next;
    });
  }, []);
  return [theme, toggle];
}

// F25: blur every amount, e.g. when opening the app in public. The switch spills ink over the
// figures on screen, or wipes it off (src/lib/inkSpill.js); the blur is the cover either way.
export function useHideAmounts() {
  const [hidden, setHidden] = useState(() => read('kym:hideAmounts') === '1');
  const toggle = useCallback(() => {
    const next = !hidden;
    setHidden(next);
    write('kym:hideAmounts', next ? '1' : null);
    const apply = () => {
      if (next) document.documentElement.dataset.hideAmounts = '';
      else delete document.documentElement.dataset.hideAmounts;
    };
    (next ? spillInk : wipeInk)(apply);
  }, [hidden]);
  return [hidden, toggle];
}
