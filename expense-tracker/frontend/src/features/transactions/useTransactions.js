import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { keys, transactionsApi } from '../../api';

export function useTransactionList({ type, q, ...range }) {
  return useInfiniteQuery({
    queryKey: [...keys.transactions, 'list', type || 'all', q || '', range],
    queryFn: async ({ pageParam }) =>
      transactionsApi.list({ limit: 30, ...range, ...(type && { type }), ...(q && { q }), ...(pageParam && { cursor: pageParam }) }),
    initialPageParam: null,
    getNextPageParam: (last) => last.meta?.nextCursor ?? undefined,
    placeholderData: (previous) => previous,
  });
}

// Work or personal (F16). Stays pending until the lists show it.
export function useSetSide() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, business }) => transactionsApi.update(id, { business }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.dashboard });
      return queryClient.invalidateQueries({ queryKey: keys.transactions });
    },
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
