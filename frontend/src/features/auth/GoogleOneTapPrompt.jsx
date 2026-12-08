import { GoogleOneTap } from '@clerk/react';
import { useLocation } from 'react-router';
import { useCurrentUser } from '../../app/useAuth';

/** Offers 1-tap Google sign-in on logged-out screens; suppressed when signed in (including demo). */
export default function GoogleOneTapPrompt({ enabled = true }) {
  const { data: user, isPending } = useCurrentUser();
  const location = useLocation();
  const from = location.state?.from || '/';

  if (!enabled || isPending || user) return null;

  return (
    <GoogleOneTap
      signInForceRedirectUrl={from}
      signUpForceRedirectUrl="/onboarding/mood"
      itpSupport
      fedCmSupport
    />
  );
}
