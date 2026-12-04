import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Download, Trash2, UserRound } from 'lucide-react';
import { useCurrentUser, useDeleteAccount } from '../../app/useAuth';
import { accountApi } from '../../api';
import { errorMessage, fieldErrors } from '../../api/client';
import Card from '../../components/ui/Card';
import Field from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { PageLoader } from '../../components/ui/States';
import MoodSettings from '../mood/MoodSettings';
import '../quick-add/forms.css';
import './settings.css';

// PRD F12: take your data with you, or delete the account. (Categories and SMS setup come later.)
const EXPORTS = [
  { dataset: 'transactions', label: 'Transactions', hint: 'Every income, expense and transfer, with items' },
  { dataset: 'sessions', label: 'Sessions', hint: 'Each consultation: client, fee, paid or not' },
  { dataset: 'clients', label: 'Clients', hint: 'With session count, paid and unpaid totals' },
  { dataset: 'bills', label: 'Bills', hint: 'Next due date, repeat, last paid' },
  { dataset: 'tasks', label: 'To-dos', hint: 'Open and done' },
  { dataset: 'categories', label: 'Categories', hint: 'Names and merchant keywords' },
];

function ExportCard() {
  return (
    <Card className="settings-card" title="Download your data" icon={Download}>
      <p className="field__hint">
        Spreadsheet files (CSV) that open in Excel or Google Sheets. Amounts in ₹ and in paise, dates in India time.
      </p>
      <ul className="export-list">
        {EXPORTS.map(({ dataset, label, hint }) => (
          <li key={dataset} className="export-list__row">
            <div>
              <p className="export-list__label">{label}</p>
              <p className="field__hint">{hint}</p>
            </div>
            <a className="btn btn--secondary btn--sm" href={accountApi.exportUrl(dataset)} download>
              <Download size={16} aria-hidden="true" />
              <span>CSV</span>
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// Mounted only while the dialog is open, so it always starts empty.
function DeleteForm({ user, onCancel }) {
  const remove = useDeleteAccount();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const emailMatches = form.email.trim().toLowerCase() === user.email.toLowerCase();

  function submit(e) {
    e.preventDefault();
    const next = {};
    if (!emailMatches) next.email = 'Type your account email exactly';
    if (user.hasPassword && !form.password) next.password = 'Enter your password';
    setErrors(next);
    if (Object.keys(next).length) return;
    remove.mutate(
      { email: form.email.trim(), ...(user.hasPassword && { password: form.password }) },
      {
        onSuccess: () => navigate('/welcome', { replace: true }),
        onError: (err) => setErrors(fieldErrors(err)),
      },
    );
  }

  const formError = remove.isError && !Object.keys(fieldErrors(remove.error)).length ? errorMessage(remove.error) : null;

  return (
    <form className="form" onSubmit={submit} noValidate>
      <p>
        This permanently deletes your account and <strong>everything in it</strong>: transactions, clients, sessions,
        bills, to-dos and categories. It can’t be undone.
      </p>
      <Field label={`Type ${user.email} to confirm`} error={errors.email}>
        {(props) => (
          <input {...props} className="input" type="email" autoComplete="off" value={form.email} onChange={set('email')} />
        )}
      </Field>
      {user.hasPassword && (
        <Field label="Your password" error={errors.password}>
          {(props) => (
            <input {...props} className="input" type="password" autoComplete="current-password" value={form.password} onChange={set('password')} />
          )}
        </Field>
      )}
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <div className="settings-actions">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Keep my account
        </Button>
        <Button type="submit" variant="danger" size="sm" icon={Trash2} loading={remove.isPending} disabled={!emailMatches}>
          Delete forever
        </Button>
      </div>
    </form>
  );
}

function DeleteCard({ user }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="settings-card settings-card--danger" title="Delete account" icon={Trash2}>
      {user.isDemo ? (
        <p className="field__hint">This is the shared demo account, so it can’t be deleted.</p>
      ) : (
        <>
          <p className="field__hint">
            Removes your account and all your data from our database right away. Download your data first if you want a copy.
          </p>
          <div className="settings-actions">
            <Button variant="danger" size="sm" icon={Trash2} onClick={() => setOpen(true)}>
              Delete my account…
            </Button>
          </div>
          <Modal open={open} onClose={() => setOpen(false)} title="Delete your account?">
            <DeleteForm user={user} onCancel={() => setOpen(false)} />
          </Modal>
        </>
      )}
    </Card>
  );
}

export default function SettingsPage() {
  const { data: user } = useCurrentUser();
  if (!user) return <PageLoader />;

  return (
    <div className="settings">
      <header className="page-head">
        <div>
          <p className="mono">Settings / {user.username}</p>
          <h1 className="page-head__title">
            Your <em>data.</em>
          </h1>
        </div>
        <Link to="/profile" className="btn btn--secondary btn--sm">
          <UserRound size={16} aria-hidden="true" />
          <span>Profile</span>
        </Link>
      </header>
      <MoodSettings />
      <ExportCard />
      <DeleteCard user={user} />
    </div>
  );
}
