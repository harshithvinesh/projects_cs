import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { authApi } from '../../api';
import { errorMessage, fieldErrors } from '../../api/client';
import { useCurrentUser, useGoogleSignIn, useLogin } from '../../app/useAuth';
import GoogleButton from '../../components/GoogleButton';
import { googleSignInEnabled } from '../../lib/config';
import Button from '../../components/ui/Button';
import Field from '../../components/ui/Field';
import { MoodChooser } from '../mood/MoodPrompt';
import './auth.css';

// mode: 'login' | 'register'
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const location = useLocation();
  const { data: user } = useCurrentUser();
  const login = useLogin();
  const google = useGoogleSignIn();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  // Register is two steps: the form, then "What kind of person are you?" (F30) before the Overview.
  const [picking, setPicking] = useState(false);
  const goOn = () => navigate(location.state?.from || '/', { replace: true });

  const submit = useMutation({
    mutationFn: async ({ name, email, password }) => {
      if (isRegister) {
        await authApi.register({ email, password, ...(name && { name }) });
        setPicking(true); // before login, so the logged-in redirect below waits for the mood step
      }
      return login.mutateAsync({ email, password }); // sign straight in after registering
    },
    onSuccess: () => !isRegister && goOn(),
    onError: (error) => setErrors(fieldErrors(error)),
  });

  if (user && picking) {
    return (
      <div className="auth">
        <main className="auth__card card">
          <p className="mono auth__crumb">
            Know your money / <b>Create account</b> / <b>2 of 2</b>
          </p>
          <h1 className="auth__title">
            What kind of person <em>are you?</em>
          </h1>
          <MoodChooser onDone={goOn} />
        </main>
      </div>
    );
  }
  if (user) return <Navigate to="/" replace />;

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  function onSubmit(e) {
    e.preventDefault();
    const next = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Enter a valid email';
    if (isRegister ? form.password.length < 8 : !form.password) {
      next.password = isRegister ? 'Use at least 8 characters' : 'Enter your password';
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    submit.mutate({ name: form.name.trim(), email: form.email.trim(), password: form.password });
  }

  const formError =
    submit.isError && !Object.keys(fieldErrors(submit.error)).length ? errorMessage(submit.error) : null;

  return (
    <div className="auth">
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

        {googleSignInEnabled && (
          <div className="auth__google">
            <GoogleButton
              text={isRegister ? 'signup_with' : 'continue_with'}
              onCredential={(credential) =>
                google.mutate(credential, { onSuccess: () => navigate(location.state?.from || '/', { replace: true }) })
              }
            />
            {google.isError && (
              <p className="form-error" role="alert">
                {errorMessage(google.error, 'Google sign-in did not work. Please try again.')}
              </p>
            )}
            <p className="auth__or">
              <span>or with email</span>
            </p>
          </div>
        )}

        {/* Local development only: show where the Google button goes and what it needs.
            Never shown in a production build, where an unconfigured button would only confuse people. */}
        {!googleSignInEnabled && import.meta.env.DEV && (
          <div className="auth__google">
            <button type="button" className="google-placeholder" disabled aria-describedby="google-setup-hint">
              <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
              </svg>
              Continue with Google
            </button>
            <p id="google-setup-hint" className="field__hint">
              Dev only: set <code>VITE_GOOGLE_CLIENT_ID</code> in <code>frontend/.env</code> and <code>GOOGLE_CLIENT_ID</code> in{' '}
              <code>backend/.env</code>, then restart, to turn this on.
            </p>
            <p className="auth__or">
              <span>or with email</span>
            </p>
          </div>
        )}

        <form className="form" onSubmit={onSubmit} noValidate>
          {isRegister && (
            <Field label="Your name (optional)" error={errors.name}>
              {(props) => (
                <input {...props} className="input" autoComplete="name" value={form.name} onChange={set('name')} />
              )}
            </Field>
          )}
          <Field label="Email" error={errors.email}>
            {(props) => (
              <input
                {...props}
                type="email"
                className="input"
                autoComplete="email"
                value={form.email}
                onChange={set('email')}
                autoFocus
              />
            )}
          </Field>
          <Field
            label="Password"
            error={errors.password}
            hint={isRegister ? 'At least 8 characters' : undefined}
          >
            {(props) => (
              <input
                {...props}
                type="password"
                className="input"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={form.password}
                onChange={set('password')}
              />
            )}
          </Field>

          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}

          <Button type="submit" loading={submit.isPending} className="form__submit">
            {isRegister ? 'Create account' : 'Log in'}
          </Button>
        </form>

        <p className="auth__switch">
          {isRegister ? 'Already have an account?' : 'New here?'}{' '}
          <Link to={isRegister ? '/login' : '/register'} state={location.state}>
            {isRegister ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      </main>
    </div>
  );
}
