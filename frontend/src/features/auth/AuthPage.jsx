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

  const submit = useMutation({
    mutationFn: async ({ name, email, password }) => {
      if (isRegister) await authApi.register({ email, password, ...(name && { name }) });
      return login.mutateAsync({ email, password }); // sign straight in after registering
    },
    onSuccess: () => navigate(location.state?.from || '/', { replace: true }),
    onError: (error) => setErrors(fieldErrors(error)),
  });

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
