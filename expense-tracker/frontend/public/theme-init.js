// Applies the saved theme and "hide amounts" before React loads (no flash of the wrong theme).
// A separate file, not inline in index.html, so the Content-Security-Policy can forbid inline
// scripts. Same keys as src/app/usePrefs.js.
try {
  if (localStorage.getItem('kym:theme') === 'light') document.documentElement.dataset.theme = 'light';
  if (localStorage.getItem('kym:hideAmounts') === '1') document.documentElement.dataset.hideAmounts = '';
} catch {
  // storage blocked: defaults apply
}
