import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoicesApi, keys } from '../../api';
import { celebrate } from '../../lib/celebrate';

export const useClientInvoices = (clientId) =>
  useQuery({
    queryKey: [...keys.invoices, clientId],
    queryFn: async () => (await invoicesApi.list({ clientId, limit: 100 })).data,
  });

/** create | markPaid | undoPaid | cancel. Each changes sessions too, and with them income and what's owed. */
export function useInvoiceAction(action) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: invoicesApi[action],
    onSuccess: () => {
      if (action === 'markPaid') celebrate();
      for (const key of [keys.invoices, keys.consultations, keys.dashboard, keys.transactions, keys.clients]) {
        queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
}
