import { useCallback, useState } from 'react';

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

// F25: blur every amount, e.g. when opening the app in public.
export function useHideAmounts() {
  const [hidden, setHidden] = useState(() => read('kym:hideAmounts') === '1');
  const toggle = useCallback(() => {
    setHidden((current) => {
      const next = !current;
      if (next) document.documentElement.dataset.hideAmounts = '';
      else delete document.documentElement.dataset.hideAmounts;
      write('kym:hideAmounts', next ? '1' : null);
      return next;
    });
  }, []);
  return [hidden, toggle];
}
