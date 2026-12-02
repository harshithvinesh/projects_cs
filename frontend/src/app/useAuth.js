import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi, keys } from '../api';
import { isUnauthorized } from '../api/client';

// The logged-in user, or null. The cookie itself is invisible to JavaScript;
// /auth/me is how the app finds out whether it is logged in.
export function useCurrentUser() {
  return useQuery({
    queryKey: keys.me,
    queryFn: async () => {
      try {
        return (await authApi.me()).data.user;
      } catch (error) {
        if (isUnauthorized(error)) return null;
        throw error;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (body) => queryClient.setQueryData(keys.me, body.data.user),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      queryClient.clear(); // drop every cached number from the previous user
      queryClient.setQueryData(keys.me, null);
    },
  });
}
