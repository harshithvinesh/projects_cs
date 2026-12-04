import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { accountApi, authApi, keys } from '../api';
import { isUnauthorized } from '../api/client';
import { clearMoodCache } from './useMood';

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

// "Sign in with Google": the button gives us an ID token; the API checks it and sets the cookie.
export function useGoogleSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.google,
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

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => queryClient.setQueryData(keys.me, (user) => (user ? { ...user, hasPassword: true } : user)),
  });
}

// PRD F12: after deleting, forget every cached number, as on log out.
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: accountApi.remove,
    onSuccess: () => {
      clearMoodCache();
      queryClient.clear();
      queryClient.setQueryData(keys.me, null);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      queryClient.clear(); // drop every cached number from the previous user
      queryClient.setQueryData(keys.me, null);
      clearMoodCache(); // a shared device shouldn't keep the last person's mood
    },
  });
}
