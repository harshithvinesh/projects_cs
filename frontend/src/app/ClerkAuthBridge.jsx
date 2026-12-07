import { useEffect, useLayoutEffect, useRef } from 'react';
import { useAuth as useClerkAuth, useUser } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import { keys } from '../api';
import { setAuthTokenGetter } from '../api/client';

// Syncs Clerk's session JWT getter into the axios client and refreshes /auth/me on auth changes.
export default function ClerkAuthBridge() {
  const { isLoaded, isSignedIn, userId, getToken } = useClerkAuth();
  const { user: clerkUser } = useUser();
  const queryClient = useQueryClient();
  const prevState = useRef(null);

  useLayoutEffect(() => {
    setAuthTokenGetter(isSignedIn ? () => getToken() : null);
    return () => setAuthTokenGetter(null);
  }, [isSignedIn, getToken]);

  useEffect(() => {
    if (!isLoaded) return;
    const next = `${isSignedIn}:${userId || ''}`;
    if (prevState.current !== null && prevState.current !== next) {
      queryClient.invalidateQueries({ queryKey: keys.me });
    }
    prevState.current = next;
  }, [isLoaded, isSignedIn, userId, queryClient]);

  const primaryEmail = clerkUser?.primaryEmailAddress?.emailAddress || null;
  const prevEmail = useRef(primaryEmail);
  useEffect(() => {
    if (prevEmail.current && primaryEmail && prevEmail.current !== primaryEmail) {
      queryClient.invalidateQueries({ queryKey: keys.me });
    }
    prevEmail.current = primaryEmail;
  }, [primaryEmail, queryClient]);

  return null;
}
