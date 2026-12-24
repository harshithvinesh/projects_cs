import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { keys, tradesApi } from '../../api';
import { celebrate } from '../../lib/celebrate';

/** The whole book: { holdings, trades, totals }. */
export const useTrades = (enabled = true) => useQuery({ queryKey: keys.trades, queryFn: async () => (await tradesApi.book()).data, enabled });

// Trades never touch transactions, so only the book itself refreshes.
export function useTradeMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.trades });
  const create = useMutation({
    mutationFn: (body) => tradesApi.create(body),
    onSuccess: () => {
      celebrate();
      return refresh();
    },
  });
  const setPrice = useMutation({ mutationFn: ({ id, pricePaise }) => tradesApi.setPrice(id, pricePaise), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id) => tradesApi.remove(id), onSuccess: refresh });
  return { create, setPrice, remove };
}
