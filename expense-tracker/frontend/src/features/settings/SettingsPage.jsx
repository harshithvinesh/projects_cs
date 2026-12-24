import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Download, QrCode, Smartphone, Trash2, UserRound } from 'lucide-react';
import { useCurrentUser, useDeleteAccount } from '../../app/useAuth';
import { useRoles } from '../../app/useRoles';
import { accountApi } from '../../api';
import { errorMessage, fieldErrors } from '../../api/client';
import Card from '../../components/ui/Card';
import Field from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { PageLoader } from '../../components/ui/States';
import UpiForm from '../invoices/UpiForm';
import RoleSettings from '../roles/RoleSettings';
import MoodSettings from '../mood/MoodSettings';
import { useInstall } from '../../lib/install';
import '../quick-add/forms.css';
import '../invoices/invoices.css';
import './settings.css';

// PRD F12: take your data with you, or delete the account. (Categories and SMS setup come later.)
const EXPORTS = [
  { dataset: 'transactions', label: 'Transactions', hint: 'Every income, expense and transfer, with items' },
  { dataset: 'sessions', label: 'Sessions', hint: 'Each consultation: client, fee, paid or not' },
  { dataset: 'clients', label: 'Clients', hint: 'With session count, paid and unpaid totals' },
  { dataset: 'invoices', label: 'Invoices', hint: 'Number, client, amount, TDS, paid or not' },
  { dataset: 'bills', label: 'Bills', hint: 'Next due date, repeat, last paid' },
  { dataset: 'loans', label: 'Loans', hint: 'Amount, rate, EMI, EMIs paid, what is left' },
  { dataset: 'trades', label: 'Trades', hint: 'Every buy and sale, charges, booked profit' },
  { dataset: 'tasks', label: 'To-dos', hint: 'Open and done' },
  { dataset: 'categories', label: 'Categories', hint: 'Names and merchant keywords' },
];

// PRD F24: open Know Your Money from the home screen, full screen, like any other app.
function InstallCard() {
  const { canInstall, installed, install } = useInstall();
  return (
    <Card className="settings-card" title="Install the app" icon={Smartphone}>
      {installed ? (
        <p className="field__hint">Installed. Open it from your home screen.</p>
      ) : canInstall ? (
        <>
          <p className="field__hint">Open Know Your Money from your home screen, full screen, like any other app.</p>
          <Button variant="secondary" onClick={install}>
            Install the app
          </Button>
        </>
      ) : (
        <p className="field__hint">
          On Android, open this site in Chrome and choose <em>Install app</em> from the ⋮ menu.
        </p>
      )}
    </Card>
  );
}

// PRD F20: the UPI ID printed on invoices.
function UpiCard({ user }) {
  return (
    <Card className="settings-card" title="Getting paid" icon={QrCode}>
      {user.isDemo ? <p className="field__hint">Invoices from the demo use a made-up UPI ID, so nobody can pay them.</p> : <UpiForm user={user} />}
    </Card>
  );
}

function ExportCard() {
  const [downloading, setDownloading] = useState(null);
  const [exportError, setExportError] = useState('');

  async function handleDownload(dataset) {
    setExportError('');
    setDownloading(dataset);
    try {
      await accountApi.exportCsv(dataset);
    } catch (err) {
      setExportError(errorMessage(err, 'Could not download CSV. Please try again.'));
    } finally {
      setDownloading(null);
    }
  }

  return (
    <Card className="settings-card" title="Download your data" icon={Download}>
      <p className="field__hint">
        Spreadsheet files (CSV) that open in Excel or Google Sheets. Amounts in ₹ and in paise, dates in India time.
      </p>
      {exportError && (
        <p className="form-error" role="alert">
          {exportError}
        </p>
      )}
      <ul className="export-list">
        {EXPORTS.map(({ dataset, label, hint }) => (
          <li key={dataset} className="export-list__row">
            <div>
              <p className="export-list__label">{label}</p>
              <p className="field__hint">{hint}</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={Download}
              loading={downloading === dataset}
              disabled={Boolean(downloading)}
              onClick={() => handleDownload(dataset)}
            >
              CSV
            </Button>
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
  const [emailInput, setEmailInput] = useState('');
  const [errors, setErrors] = useState({});
  const emailMatches = emailInput.trim().toLowerCase() === user.email.toLowerCase();

  function submit(e) {
    e.preventDefault();
    if (!emailMatches) {
      setErrors({ email: 'Type your account email exactly' });
      return;
    }
    setErrors({});
    remove.mutate(
      { email: emailInput.trim() },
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
          <input
            {...props}
            className="input"
            type="email"
            autoComplete="off"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
          />
        )}
      </Field>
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
            Removes your account and all your data from our database and Clerk right away. Download your data first if you want a copy.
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
  const { clients } = useRoles();
  if (!user) return <PageLoader />;

  return (
    <div className="settings">
      <header className="page-head">
        <div>
          <h1 className="page-head__title">
            Your <em>settings.</em>
          </h1>
        </div>
        <Link to="/profile" className="btn btn--secondary btn--sm">
          <UserRound size={16} aria-hidden="true" />
          <span>Profile</span>
        </Link>
      </header>
      <RoleSettings />
      <MoodSettings />
      {clients && <UpiCard user={user} />}
      <InstallCard />
      <ExportCard />
      <DeleteCard user={user} />
    </div>
  );
}
