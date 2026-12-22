import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { billsApi, keys, tasksApi } from '../../api';
import { celebrate } from '../../lib/celebrate';

// ---------- bills (F18 "You pay") ----------
export const useBills = () => useQuery({ queryKey: keys.bills, queryFn: async () => (await billsApi.list()).data });

// Paying creates (and undo removes) an expense, so every money view refreshes.
function useRefreshMoney() {
  const queryClient = useQueryClient();
  return () => {
    for (const key of [keys.bills, keys.dashboard, keys.transactions]) queryClient.invalidateQueries({ queryKey: key });
  };
}

export function useToggleBillPaid() {
  const refresh = useRefreshMoney();
  return useMutation({
    mutationFn: ({ id, paid }) => (paid ? billsApi.pay(id) : billsApi.unpay(id)),
    onSuccess: (_data, { paid }) => paid && celebrate(),
    onSettled: refresh,
  });
}

export function useCreateBill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => billsApi.create(body),
    onSuccess: () => {
      celebrate();
      return queryClient.invalidateQueries({ queryKey: keys.bills });
    },
  });
}

// ---------- subscriptions (F33): bills shown as taps ----------
export function useSubscriptionMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.bills });
  // Turning a tap is optimistic: it shuts at once and opens again if the save fails.
  const turn = useMutation({
    mutationFn: ({ id, stopped }) => billsApi.update(id, { stopped }),
    onMutate: async ({ id, stopped }) => {
      await queryClient.cancelQueries({ queryKey: keys.bills });
      const before = queryClient.getQueryData(keys.bills);
      const stoppedAt = stopped ? new Date().toISOString() : null;
      queryClient.setQueryData(keys.bills, (list = []) => list.map((b) => (b.id === id ? { ...b, stoppedAt } : b)));
      return { before };
    },
    onError: (_err, _vars, ctx) => queryClient.setQueryData(keys.bills, ctx?.before),
    onSettled: refresh,
  });
  const remove = useMutation({ mutationFn: (id) => billsApi.remove(id), onSuccess: refresh });
  return { turn, remove };
}

// ---------- tasks (F19 "To do") ----------
export const useTasks = () => useQuery({ queryKey: keys.tasks, queryFn: async () => (await tasksApi.list({ done: 'all' })).data });

export function useTaskMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.tasks });
  const create = useMutation({ mutationFn: (body) => tasksApi.create(body), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id) => tasksApi.remove(id), onSuccess: refresh });
  // Ticking is optimistic: the box flips at once and rolls back if the save fails.
  const toggle = useMutation({
    mutationFn: ({ id, done }) => tasksApi.update(id, { done }),
    onMutate: async ({ id, done }) => {
      await queryClient.cancelQueries({ queryKey: keys.tasks });
      const before = queryClient.getQueryData(keys.tasks);
      queryClient.setQueryData(keys.tasks, (list = []) => list.map((t) => (t.id === id ? { ...t, done } : t)));
      return { before };
    },
    onError: (_err, _vars, ctx) => queryClient.setQueryData(keys.tasks, ctx?.before),
    onSettled: refresh,
  });
  return { create, remove, toggle };
}
