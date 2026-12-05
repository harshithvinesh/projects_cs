import { skyStep } from '../../lib/budget';
import { lateReasons } from '../../lib/storm';
import { useBudgetNumbers } from './useBudget';
import { useOwed } from './useDashboard';
import { useBills } from './useDues';

/**
 * The Rainy sky's step (spec: docs/superpowers/specs/2026-12-05-budget-weather-design.md): the budget's
 * step (sun / cloud / rain / storm), raised to storm by a late bill or a client late paying. Follows the
 * budget slider's draft. null while loading or after an error (the sky then shows the calm step).
 */
export function useWeather() {
  const n = useBudgetNumbers();
  const bills = useBills();
  const owed = useOwed();
  if (n.loading || n.error || !bills.data || !owed.data) return null;
  const late = lateReasons({ bills: bills.data, owed: owed.data });
  return skyStep({ ratio: n.ratio, lateBill: late.includes('bill-late'), lateClient: late.includes('client-late') });
}
