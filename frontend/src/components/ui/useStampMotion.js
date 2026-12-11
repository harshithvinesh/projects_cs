import { useMood } from '../../app/useMood';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Whether the PAID stamp itself is shown (callers wait for it before a paid row leaves the list). */
export function useStampMotion() {
  const { effects } = useMood();
  return effects && !reducedMotion();
}
