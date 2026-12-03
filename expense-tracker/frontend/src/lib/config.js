// Build-time settings from Vite env (VITE_*). Names only in docs/ARCHITECTURE.md §10.

// The Google OAuth web client ID. Unset → Google sign-in is hidden everywhere.
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
export const googleSignInEnabled = Boolean(GOOGLE_CLIENT_ID);
