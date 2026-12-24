import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authApi, keys } from '../api';
import { clientsVisible, demoClientsOn, tradesVisible } from '../lib/roles';
import { useCurrentUser } from './useAuth';

// Roles (F31) live in /auth/me. The shared demo account can't save, so its choice stays in this browser tab.
const KEY = 'kym:roles';

function readDemo() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}

/** Forget a demo tab's roles (logout), so the next visitor starts fresh. */
export function clearDemoRoles() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // blocked storage: there was nothing to forget
  }
}

/** The account's roles, whether Clients and Trades show, and save({ roles }) or save({ clientsOn }). */
export function useRoles() {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  const isDemo = Boolean(user?.isDemo);
  // Until the API sends roles (or before login) everything shows.
  const { roles = [], clientsOn = null } = { ...user, ...(isDemo && readDemo()) };

  const mutation = useMutation({
    mutationFn: authApi.updatePreferences,
    onSuccess: (body) => {
      queryClient.setQueryData(keys.me, body.data.user);
      queryClient.invalidateQueries({ queryKey: keys.categories }); // a new role brings its income category
    },
  });
  const { mutateAsync } = mutation;

  const save = useCallback(
    async (changes) => {
      if (!isDemo) return mutateAsync(changes);
      const next = { roles, clientsOn, ...changes };
      if (changes.roles) next.clientsOn = demoClientsOn(roles, changes.roles, clientsOn);
      try {
        sessionStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // blocked storage: it still applies until the account is loaded again
      }
      queryClient.setQueryData(keys.me, (u) => (u ? { ...u, ...next } : u));
      return null;
    },
    [isDemo, mutateAsync, queryClient, roles, clientsOn],
  );

  return {
    roles,
    clients: clientsVisible(roles, clientsOn),
    trades: tradesVisible(roles),
    chosen: isDemo || user?.rolesChosenAt !== null,
    save,
    saving: mutation.isPending,
    error: mutation.error,
    isDemo,
  };
}
