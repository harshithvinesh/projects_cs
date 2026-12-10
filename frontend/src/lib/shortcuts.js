// Home-screen shortcuts of the installed app (public/manifest.webmanifest) open "/?add=expense|session".
// Turns that query into a Quick add mode; anything else gives null.
const MODES = { expense: 'EXPENSE', session: 'CONSULTATION' };

export function addModeFromSearch(search) {
  const value = new URLSearchParams(search).get('add');
  return Object.hasOwn(MODES, value ?? '') ? MODES[value] : null;
}
