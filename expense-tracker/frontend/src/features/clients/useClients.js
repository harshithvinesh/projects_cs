import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clientsApi, consultationsApi, keys } from '../../api';

export const useClients = () => useQuery({ queryKey: keys.clients, queryFn: async () => (await clientsApi.list()).data });

export const useClientSessions = (clientId) =>
  useQuery({
    queryKey: [...keys.consultations, 'client', clientId],
    queryFn: async () => (await consultationsApi.list({ clientId, limit: 100 })).data,
    enabled: Boolean(clientId),
  });

export function useCreateClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name) => clientsApi.create({ name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.clients }),
  });
}

// TDS (PRD F13): a client's rate, and one session's TDS. Both change totals elsewhere, so refresh broadly.
const refreshAfterTds = (queryClient) => {
  for (const key of [keys.clients, keys.consultations, keys.dashboard, keys.transactions]) {
    queryClient.invalidateQueries({ queryKey: key });
  }
};

export function useUpdateClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => clientsApi.update(id, body),
    onSuccess: () => refreshAfterTds(queryClient),
  });
}

export function useUpdateSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => consultationsApi.update(id, body),
    onSuccess: () => refreshAfterTds(queryClient),
  });
}
