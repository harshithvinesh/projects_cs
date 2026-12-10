import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { keys, plannedBuysApi } from '../../api';
import { celebrate } from '../../lib/celebrate';

// Planned buys (spec: docs/superpowers/specs/2026-12-10-planned-buys-design.md): { items, totals }.
export const usePlannedBuys = () =>
  useQuery({ queryKey: keys.plannedBuys, queryFn: async () => (await plannedBuysApi.list()).data });

// Set-asides change the Budget card; buying (and undoing it) adds or removes an expense too.
function usePlannedBuyMutation(mutationFn, { money = false, cheer = false } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => cheer && celebrate(),
    onSettled: () => {
      const list = [keys.plannedBuys, keys.dashboard, ...(money ? [keys.transactions] : [])];
      return Promise.all(list.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
}

export function usePlannedBuyMutations() {
  return {
    create: usePlannedBuyMutation((body) => plannedBuysApi.create(body), { cheer: true }),
    update: usePlannedBuyMutation(({ id, ...body }) => plannedBuysApi.update(id, body)),
    remove: usePlannedBuyMutation((id) => plannedBuysApi.remove(id), { money: true }),
    setAside: usePlannedBuyMutation(({ id, amountPaise }) => plannedBuysApi.setAside(id, amountPaise), { cheer: true }),
    undoSetAside: usePlannedBuyMutation((id) => plannedBuysApi.undoSetAside(id)),
    bought: usePlannedBuyMutation(({ id, paidPaise }) => plannedBuysApi.bought(id, paidPaise), { money: true, cheer: true }),
    undoBought: usePlannedBuyMutation((id) => plannedBuysApi.undoBought(id), { money: true }),
  };
}
