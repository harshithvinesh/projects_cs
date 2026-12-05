import { stormReasons } from '../../lib/storm';
import { useOwed, useSummary } from './useDashboard';
import { useBills } from './useDues';

/** Whether the rainy sky should storm (rainy sky spec): from bills, unpaid sessions and this month. */
export function useStorm() {
  const bills = useBills();
  const owed = useOwed();
  const month = useSummary(); // always this month, whatever period the page shows
  return stormReasons({ bills: bills.data, owed: owed.data, summary: month.data }).length > 0;
}
