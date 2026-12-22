import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { keys, transactionsApi } from '../../api';

export function useTransactionList({ type, q }) {
  return useInfiniteQuery({
    queryKey: [...keys.transactions, 'list', type || 'all', q || ''],
    queryFn: async ({ pageParam }) =>
      transactionsApi.list({ limit: 30, ...(type && { type }), ...(q && { q }), ...(pageParam && { cursor: pageParam }) }),
    initialPageParam: null,
    getNextPageParam: (last) => last.meta?.nextCursor ?? undefined,
    placeholderData: (previous) => previous,
  });
}

// Deleting a session's income sets that session back to unpaid, and deleting a planned buy's expense
// reopens it (backend), so refresh those too.
export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => transactionsApi.remove(id),
    onSuccess: () => {
      for (const key of [keys.transactions, keys.dashboard, keys.consultations, keys.invoices, keys.clients, keys.plannedBuys]) {
        queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
}
