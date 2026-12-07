import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useClerk } from '@clerk/react';
import { Camera, LogOut, Settings, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { useCurrentUser, useLogout, useUpdateProfile } from '../../app/useAuth';
import { errorMessage, fieldErrors } from '../../api/client';
import Card from '../../components/ui/Card';
import Field from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import { PageLoader } from '../../components/ui/States';
import { imageFileToAvatar } from '../../lib/image';
import { formatMonthYear } from '../../lib/dates';
import '../quick-add/forms.css';
import './profile.css';

// PRD F1: your details and photo.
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
        <Field label="Email" hint={user.isDemo ? 'Demo account email.' : 'Managed in your Clerk account.'}>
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

function SecurityCard({ user }) {
  const clerk = useClerk();
  return (
    <Card className="profile-card" title="Sign-in & security" icon={ShieldCheck}>
      <p className="field__hint">
        {user.isDemo
          ? 'The shared demo account uses a read-only demo session.'
          : 'Manage your email address, password, and connected sign-in methods.'}
      </p>
      {!user.isDemo && (
        <div className="profile-actions">
          <Button type="button" variant="secondary" size="sm" icon={ShieldCheck} onClick={() => clerk.openUserProfile()}>
            Manage sign-in &amp; security
          </Button>
        </div>
      )}
      <p className="mono">Member since {formatMonthYear(new Date(user.createdAt))}</p>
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
          This is the shared demo account, so its details, photo and sign-in can’t be changed. Everything else is yours to try.
        </p>
      )}
      {/* A disabled fieldset turns off every input and button inside it in one place. */}
      <fieldset className="profile__grid profile__lock" disabled={user.isDemo}>
        <DetailsCard key={`${user.id}:${user.email}`} user={user} />
        <div className="profile__side">
          <SecurityCard user={user} />
        </div>
      </fieldset>
    </div>
  );
}
