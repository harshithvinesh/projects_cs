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
