// Build-time settings from Vite env (VITE_*). Names only in docs/ARCHITECTURE.md §10.

// Clerk publishable key for @clerk/react.
export const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || '';
