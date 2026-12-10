import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { SignIn, SignUp, useAuth as useClerkAuth } from '@clerk/react';
import { ArrowLeft } from 'lucide-react';
import { errorMessage } from '../../api/client';
import { useCurrentUser, useDemoLogin, useLogout } from '../../app/useAuth';
import Button from '../../components/ui/Button';
import GoogleOneTapPrompt from './GoogleOneTapPrompt';
import './auth.css';

// mode: 'login' | 'register'
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const location = useLocation();
  const { data: user, isError, error } = useCurrentUser();
  const { isSignedIn } = useClerkAuth();
  const logout = useLogout();
  const demo = useDemoLogin();
  // Clerk has a session but our API refused it. Clerk's form would redirect straight back,
  // so show why and offer a way out instead.
  const refused = isSignedIn && isError;
  const from = location.state?.from || '/';

  if (user) {
    if (isRegister && !user.moodChosenAt) return <Navigate to="/onboarding/mood" replace />;
    return <Navigate to={from} replace />;
  }

  return (
    <div className="auth">
      <GoogleOneTapPrompt />
      <Link to="/welcome" className="auth__back">
        <ArrowLeft size={16} aria-hidden="true" /> Back
      </Link>
      <main className="auth__card card">
        <p className="mono auth__crumb">
          Know your money / <b>{isRegister ? 'Create account' : 'Log in'}</b>
        </p>
        <h1 className="auth__title">
          {isRegister ? (
            <>
              Create your <em>account.</em>
            </>
          ) : (
            <>
              Welcome <em>back.</em>
            </>
          )}
        </h1>
        <p className="auth__subtitle">
          {isRegister ? 'Track what you earn and what you spend, in one place.' : 'Log in to see your dashboard.'}
        </p>

        <div className="auth__clerk">
          {refused ? (
            <div className="auth__refused" role="alert">
              <p className="form-error">
                {errorMessage(error, "You're signed in, but we couldn't open your account.")}
              </p>
              <Button type="button" variant="secondary" loading={logout.isPending} onClick={() => logout.mutate()}>
                Sign out and try again
              </Button>
            </div>
          ) : isRegister ? (
            <SignUp
              routing="path"
              path="/register"
              signInUrl="/login"
              forceRedirectUrl="/onboarding/mood"
              fallbackRedirectUrl="/onboarding/mood"
            />
          ) : (
            <SignIn routing="path" path="/login" signUpUrl="/register" fallbackRedirectUrl={from} />
          )}
        </div>

        {!isRegister && (
          <div className="auth__demo">
            <p className="auth__or">
              <span>or</span>
            </p>
            <Button
              type="button"
              variant="secondary"
              loading={demo.isPending}
              onClick={() => demo.mutate(undefined, { onSuccess: () => navigate(from, { replace: true }) })}
            >
              Try live demo
            </Button>
            {demo.isError && (
              <p className="form-error" role="alert">
                {errorMessage(demo.error, 'Could not start the demo right now.')}
              </p>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
