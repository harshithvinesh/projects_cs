import { useAuth as useClerkAuth } from '@clerk/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { accountApi, authApi, keys } from '../api';
import { isUnauthorized } from '../api/client';
import { clearMoodCache } from './useMood';

// The logged-in user from PostgreSQL (/auth/me), or null.
// Works for both Clerk users (Bearer JWT) and the shared demo account (httpOnly cookie).
// Signed in with Clerk but refused by the API (401/403/409): that's an error, not "logged out",
// so the login page can say why instead of bouncing to Welcome.
export function useCurrentUser() {
  const { isLoaded, isSignedIn } = useClerkAuth();
  return useQuery({
    queryKey: keys.me,
    enabled: isLoaded,
    queryFn: async () => {
      try {
        return (await authApi.me()).data.user;
      } catch (error) {
        if (isUnauthorized(error) && !isSignedIn) return null;
        throw error;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useDemoLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.demo,
    onSuccess: (body) => queryClient.setQueryData(keys.me, body.data.user),
  });
}

// Profile edits keep the cached user in step, so the avatar in the top bar updates at once.
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.updateProfile,
    onSuccess: (body) => queryClient.setQueryData(keys.me, body.data.user),
  });
}

// PRD F12: after deleting, forget every cached number and sign out of Clerk cleanly.
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  const { isSignedIn, signOut } = useClerkAuth();
  return useMutation({
    mutationFn: accountApi.remove,
    onSuccess: async () => {
      clearMoodCache();
      queryClient.clear();
      queryClient.setQueryData(keys.me, null);
      if (isSignedIn) await signOut().catch(() => {});
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const { isSignedIn, signOut } = useClerkAuth();
  return useMutation({
    mutationFn: async () => {
      await authApi.logout().catch(() => {});
      if (isSignedIn) await signOut();
    },
    onSettled: () => {
      queryClient.clear(); // drop every cached number from the previous user
      queryClient.setQueryData(keys.me, null);
      clearMoodCache(); // a shared device shouldn't keep the last person's mood
    },
  });
}
