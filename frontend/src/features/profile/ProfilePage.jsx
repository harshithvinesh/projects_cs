import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Camera, KeyRound, LogOut, Settings, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { useChangePassword, useCurrentUser, useLogout, useUpdateProfile } from '../../app/useAuth';
import { errorMessage, fieldErrors } from '../../api/client';
import Card from '../../components/ui/Card';
import Field from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import { PageLoader } from '../../components/ui/States';
import { googleSignInEnabled } from '../../lib/config';
import { imageFileToAvatar } from '../../lib/image';
import { formatMonthYear } from '../../lib/dates';
import '../quick-add/forms.css';
import './profile.css';

// PRD F1: your details, photo and sign-in methods.
function DetailsCard({ user }) {
  const update = useUpdateProfile();
  const fileRef = useRef(null);
  const [form, setForm] = useState({ name: user.name || '', username: user.username || '' });
  const [errors, setErrors] = useState({});
  const [photoError, setPhotoError] = useState('');
  const [saved, setSaved] = useState(false);
  const dirty = form.name.trim() !== (user.name || '') || form.username.trim() !== (user.username || '');

  const set = (name) => (e) => {
    setSaved(false);
    setForm((f) => ({ ...f, [name]: e.target.value }));
  };

  function save(e) {
    e.preventDefault();
    const next = {};
    if (form.username.trim().length < 2) next.username = 'At least 2 characters';
    setErrors(next);
    if (Object.keys(next).length) return;
    update.mutate(
      { name: form.name.trim() || null, username: form.username.trim() },
      { onSuccess: () => setSaved(true), onError: (err) => setErrors(fieldErrors(err)) },
    );
  }

  async function choosePhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // let the same file be picked again
    if (!file) return;
    setPhotoError('');
    try {
      const avatar = await imageFileToAvatar(file);
      update.mutate({ avatar }, { onError: (err) => setPhotoError(errorMessage(err)) });
    } catch (err) {
      setPhotoError(err.message);
    }
  }

  return (
    <Card className="profile-card profile-details" title="Details" icon={UserRound}>
      <div className="profile-photo">
        <Avatar user={user} size={96} className="profile-photo__img" />
        <div className="profile-photo__actions">
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => fileRef.current?.click()} disabled={update.isPending}>
            <Camera size={16} aria-hidden="true" />
            <span>{user.avatar ? 'Change photo' : 'Add a photo'}</span>
          </button>
          {user.avatar && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => update.mutate({ avatar: null })} disabled={update.isPending}>
              <Trash2 size={16} aria-hidden="true" />
              <span>Remove</span>
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choosePhoto} />
          <p className="field__hint">Cropped to a square and shrunk before it’s saved.</p>
          {photoError && (
            <p className="field__error" role="alert">
              {photoError}
            </p>
          )}
        </div>
      </div>

      <form className="form" onSubmit={save} noValidate>
        <div className="form__row">
          <Field label="Name" error={errors.name}>
            {(props) => <input {...props} className="input" autoComplete="name" value={form.name} onChange={set('name')} maxLength={80} />}
          </Field>
          <Field label="Username" error={errors.username}>
            {(props) => <input {...props} className="input" autoComplete="username" value={form.username} onChange={set('username')} maxLength={40} />}
          </Field>
        </div>
        <Field label="Email" hint="Your sign-in email can’t be changed here.">
          {(props) => <input {...props} className="input" value={user.email} readOnly />}
        </Field>
        <div className="profile-actions">
          <Button type="submit" size="sm" loading={update.isPending} disabled={!dirty}>
            Save changes
          </Button>
          {saved && !dirty && (
            <span className="mono" role="status">
              Saved ✓
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}

function SignInCard({ user }) {
  return (
    <Card className="profile-card" title="Sign-in" icon={ShieldCheck}>
      <ul className="signin-list">
        <li>
          <span>Email &amp; password</span>
          <span className={`status ${user.hasPassword ? 'status--paid' : ''}`}>
            <i aria-hidden="true" />
            {user.hasPassword ? 'Set' : 'Not set'}
          </span>
        </li>
        <li>
          <span>Google</span>
          <span className={`status ${user.googleLinked ? 'status--paid' : ''}`}>
            <i aria-hidden="true" />
            {user.googleLinked ? 'Connected' : 'Not connected'}
          </span>
        </li>
      </ul>
      {!user.googleLinked && googleSignInEnabled && (
        <p className="field__hint">To connect Google, log out and choose “Continue with Google” using {user.email}.</p>
      )}
      <p className="mono">Member since {formatMonthYear(new Date(user.createdAt))}</p>
    </Card>
  );
}

function PasswordCard({ user }) {
  const change = useChangePassword();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(false);
  const set = (name) => (e) => {
    setDone(false);
    setForm((f) => ({ ...f, [name]: e.target.value }));
  };

  function submit(e) {
    e.preventDefault();
    const next = {};
    if (user.hasPassword && !form.current) next.currentPassword = 'Enter your current password';
    if (form.next.length < 8) next.newPassword = 'Use at least 8 characters';
    else if (form.next !== form.confirm) next.confirm = 'The two passwords don’t match';
    setErrors(next);
    if (Object.keys(next).length) return;
    change.mutate(
      { ...(user.hasPassword && { currentPassword: form.current }), newPassword: form.next },
      {
        onSuccess: () => {
          setForm({ current: '', next: '', confirm: '' });
          setDone(true);
        },
        onError: (err) => setErrors(fieldErrors(err)),
      },
    );
  }

  const formError = change.isError && !Object.keys(fieldErrors(change.error)).length ? errorMessage(change.error) : null;

  return (
    <Card className="profile-card" title={user.hasPassword ? 'Change password' : 'Set a password'} icon={KeyRound}>
      {!user.hasPassword && <p className="field__hint">You sign in with Google. Add a password to also sign in with your email.</p>}
      <form className="form" onSubmit={submit} noValidate>
        {user.hasPassword && (
          <Field label="Current password" error={errors.currentPassword}>
            {(props) => <input {...props} type="password" className="input" autoComplete="current-password" value={form.current} onChange={set('current')} />}
          </Field>
        )}
        <div className="form__row">
          <Field label="New password" error={errors.newPassword} hint="At least 8 characters">
            {(props) => <input {...props} type="password" className="input" autoComplete="new-password" value={form.next} onChange={set('next')} />}
          </Field>
          <Field label="Repeat it" error={errors.confirm}>
            {(props) => <input {...props} type="password" className="input" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />}
          </Field>
        </div>
        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}
        <div className="profile-actions">
          <Button type="submit" size="sm" loading={change.isPending}>
            {user.hasPassword ? 'Change password' : 'Set password'}
          </Button>
          {done && (
            <span className="mono" role="status">
              Password saved ✓
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}

export default function ProfilePage() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  if (!user) return <PageLoader />;

  return (
    <div className="profile">
      <header className="page-head">
        <div>
          <p className="mono">Profile / {user.username}</p>
          <h1 className="page-head__title">
            Your <em>profile.</em>
          </h1>
        </div>
        <div className="profile-head-actions">
          <Link to="/settings" className="btn btn--secondary btn--sm">
            <Settings size={16} aria-hidden="true" />
            <span>Settings</span>
          </Link>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/welcome', { replace: true }) })}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </header>
      {user.isDemo && (
        <p className="profile-demo" role="note">
          This is the shared demo account, so its details, photo and password can’t be changed. Everything else is yours to try.
        </p>
      )}
      {/* A disabled fieldset turns off every input and button inside it in one place. */}
      <fieldset className="profile__grid profile__lock" disabled={user.isDemo}>
        <DetailsCard key={user.id} user={user} />
        <div className="profile__side">
          <SignInCard user={user} />
          <PasswordCard user={user} />
        </div>
      </fieldset>
    </div>
  );
}
