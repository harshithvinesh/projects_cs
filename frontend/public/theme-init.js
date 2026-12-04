// Applies the saved theme, "hide amounts" and mood before React loads (no flash of the wrong look).
// A separate file, not inline in index.html, so the Content-Security-Policy can forbid inline
// scripts. Same keys as src/app/usePrefs.js and src/app/useMood.js (the demo's mood is per tab).
try {
  if (localStorage.getItem('kym:theme') === 'light') document.documentElement.dataset.theme = 'light';
  if (localStorage.getItem('kym:hideAmounts') === '1') document.documentElement.dataset.hideAmounts = '';
  var mood = String(sessionStorage.getItem('kym:mood') || localStorage.getItem('kym:mood') || '').toLowerCase();
  if (['rainy', 'sunny', 'spring', 'autumn', 'winter', 'night'].indexOf(mood) !== -1) {
    document.documentElement.dataset.mood = mood;
  }
} catch {
  // storage blocked: defaults apply
}
