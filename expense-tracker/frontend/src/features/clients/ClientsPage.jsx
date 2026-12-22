import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { BriefcaseBusiness, FileText, Plus, Users } from 'lucide-react';
import { errorMessage } from '../../api/client';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR, paiseToInput, percentToBp, rupeesToPaiseOrZero } from '../../lib/money';
import { daysAgo, formatDay } from '../../lib/dates';
import { useSetConsultationStatus } from '../dashboard/useDashboard';
import { useClients, useClientSessions, useCreateClient, useUpdateClient, useUpdateSession } from './useClients';
import InvoiceDialog from '../invoices/InvoiceDialog';
import { useClientInvoices } from '../invoices/useInvoices';
import RowTide from '../../components/ui/RowTide';
import ClientSky from '../mood/ClientSky';
import { clientWeather } from '../../lib/clientWeather';
import './clients.css';

const STATUS_LABEL = { PAID: 'Paid', UNPAID: 'Unpaid', CANCELLED: 'Cancelled' };

function AddClient({ onAdded }) {
  const [name, setName] = useState('');
  const create = useCreateClient();
  const conflict = create.error?.response?.status === 409;

  function submit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    create.mutate(name.trim(), {
      onSuccess: (body) => {
        setName('');
        onAdded(body.data.id);
      },
    });
  }

  return (
    <form className="add-client" onSubmit={submit}>
      <label className="visually-hidden" htmlFor="new-client">
        New client name
      </label>
      <input id="new-client" className="input" placeholder="New client name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
      <button type="submit" className="icon-btn icon-btn--ink" aria-label="Add client" disabled={create.isPending}>
        <Plus size={16} />
      </button>
      {create.isError && (
        <p className="field__error add-client__error" role="alert">
          {conflict ? 'You already have a client with this name.' : errorMessage(create.error)}
        </p>
      )}
    </form>
  );
}

// The client's TDS rate in %, saved on blur or Enter. Only new sessions use it.
function TdsRate({ client }) {
  const [text, setText] = useState(String(client.tdsRateBp / 100));
  const [error, setError] = useState('');
  const update = useUpdateClient();

  function save() {
    const tdsRateBp = percentToBp(text);
    if (tdsRateBp === null) {
      setError('Enter a rate from 0 to 50, e.g. 10');
      return;
    }
    setError('');
    if (tdsRateBp === client.tdsRateBp) return;
    update.mutate({ id: client.id, tdsRateBp }, { onError: (err) => setError(errorMessage(err)) });
  }

  return (
    <div className="tds-rate">
      <label className="mono" htmlFor={`tds-rate-${client.id}`}>
        TDS rate
      </label>
      <div className="input-suffix">
        <input
          id={`tds-rate-${client.id}`}
          className="input num"
          inputMode="decimal"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-describedby={`tds-rate-help-${client.id}`}
          aria-invalid={error ? 'true' : undefined}
        />
        <span aria-hidden="true">%</span>
      </div>
      <p id={`tds-rate-help-${client.id}`} className={error ? 'field__error' : 'field__hint'} role={error ? 'alert' : undefined}>
        {error || 'Used for new sessions. 0 if they don’t deduct.'}
      </p>
    </div>
  );
}

// One session's TDS, editable in the table; saved on blur or Enter.
function TdsCell({ session }) {
  const [text, setText] = useState(paiseToInput(session.tdsPaise));
  const [error, setError] = useState('');
  const update = useUpdateSession();

  function save() {
    const tdsPaise = rupeesToPaiseOrZero(text);
    if (tdsPaise === null) return setError('Enter an amount, or 0');
    if (tdsPaise > session.feePaise) return setError('More than the fee');
    setError('');
    if (tdsPaise === session.tdsPaise) return undefined;
    return update.mutate({ id: session.id, tdsPaise }, { onError: (err) => setError(errorMessage(err)) });
  }

  return (
    <div className="tds-cell">
      <input
        className="input input--cell num"
        inputMode="decimal"
        aria-label={`TDS for the session on ${formatDay(session.date)}`}
        aria-invalid={error ? 'true' : undefined}
        value={text}
        disabled={update.isPending}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      {error && (
        <span className="field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

const INVOICE_LABEL = { SENT: 'Not paid yet', PAID: 'Paid', CANCELLED: 'Cancelled' };
const INVOICE_STATUS = { SENT: 'unpaid', PAID: 'paid', CANCELLED: 'cancelled' };

function Invoices({ invoices, onOpen }) {
  if (invoices.isError) return <ErrorState error={invoices.error} onRetry={invoices.refetch} />;
  if (!invoices.data?.length) return null;
  return (
    <section aria-labelledby="client-invoices">
      <h3 id="client-invoices" className="mono">
        Invoices
      </h3>
      <ul className="invoice-list">
        {invoices.data.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => onOpen(i)}>
              <span className="mono">{i.number}</span>
              <span className={`status status--${INVOICE_STATUS[i.status]}`}>
                <i aria-hidden="true" />
                {INVOICE_LABEL[i.status]}
              </span>
              <span className="num">{formatINR(i.payPaise)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Sessions({ client, onLogSession }) {
  const sessions = useClientSessions(client.id);
  const setStatus = useSetConsultationStatus();
  const invoices = useClientInvoices(client.id);
  const [dialog, setDialog] = useState(null); // { invoice } while the invoice dialog is open; invoice null = a new one
  const rows = sessions.data || [];
  const billable = rows.filter((s) => s.status === 'UNPAID' && !s.invoiceId).reverse(); // oldest first
  // What reaches the bank: fee − TDS (PRD F13).
  const sum = (status) => rows.filter((s) => s.status === status).reduce((t, s) => t + s.feePaise - s.tdsPaise, 0);

  return (
    <section className="card client-detail" aria-label={`Sessions with ${client.name}`}>
      <ClientSky weather={clientWeather(rows)} />
      <header className="client-detail__head">
        <div>
          <h2 className="client-detail__name">{client.name}</h2>
          <p className="client-detail__count">
            {rows.length} session{rows.length === 1 ? '' : 's'}
          </p>
        </div>
        <TdsRate key={client.id} client={client} />
        <button type="button" className="btn btn--secondary btn--sm" onClick={onLogSession} aria-label="Log a session">
          <BriefcaseBusiness size={16} aria-hidden="true" />
          <span>Log a session</span>
        </button>
        {billable.length > 0 && (
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setDialog({ invoice: null })} aria-label="Make an invoice">
            <FileText size={16} aria-hidden="true" />
            <span>Make an invoice</span>
          </button>
        )}
      </header>
      <div className="client-detail__totals">
        <div>
          <p className="mono">Received</p>
          <p className="client-detail__value num">{formatINR(sum('PAID'))}</p>
        </div>
        <div>
          <p className="mono">Still owed</p>
          <p className="client-detail__value num">{formatINR(sum('UNPAID'))}</p>
        </div>
      </div>

      <Invoices invoices={invoices} onOpen={(invoice) => setDialog({ invoice })} />

      {sessions.isPending ? (
        <div className="stack">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={40} radius={10} />
          ))}
        </div>
      ) : sessions.isError ? (
        <ErrorState error={sessions.error} onRetry={sessions.refetch} />
      ) : rows.length === 0 ? (
        <EmptyState icon={BriefcaseBusiness} title="No sessions yet">
          Log a session with {client.name} and it shows up here.
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <caption className="visually-hidden">Sessions with {client.name}</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Status</th>
                <th scope="col" className="ta-right">
                  Fee
                </th>
                <th scope="col" className="ta-right">
                  TDS
                </th>
                <th scope="col" className="ta-right">
                  Received
                </th>
                <th scope="col" className="ta-right">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const late = s.status === 'UNPAID' ? daysAgo(s.date) : 0;
                const busy = setStatus.isPending && setStatus.variables?.id === s.id;
                return (
                  <tr key={s.id}>
                    <td>
                      <span className="mono">{formatDay(s.date)}</span>
                    </td>
                    <td>
                      <span className={`status status--${s.status.toLowerCase()}`}>
                        <i aria-hidden="true" />
                        {STATUS_LABEL[s.status]}
                        {late > 0 && ` · ${late}d`}
                      </span>
                    </td>
                    <td className="ta-right num">{formatINR(s.feePaise)}</td>
                    <td className="ta-right">
                      {s.invoiceId ? (
                        <span className="num" title="On an invoice, so it can’t be changed">
                          {formatINR(s.tdsPaise)}
                        </span>
                      ) : (
                        <TdsCell key={`${s.id}:${s.tdsPaise}`} session={s} />
                      )}
                    </td>
                    <td className="ta-right num">{formatINR(s.feePaise - s.tdsPaise)}</td>
                    <td className="ta-right">
                      {s.status === 'UNPAID' && (
                        <button type="button" className="mini-btn mini-btn--ink" disabled={busy} onClick={() => setStatus.mutate({ id: s.id, status: 'PAID' })}>
                          MARK PAID
                        </button>
                      )}
                      {s.status === 'PAID' && (
                        <button type="button" className="mini-btn" disabled={busy} onClick={() => setStatus.mutate({ id: s.id, status: 'UNPAID' })}>
                          UNDO
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {setStatus.isError && (
        <p className="form-error" role="alert">
          {errorMessage(setStatus.error)}
        </p>
      )}
      {dialog && <InvoiceDialog client={client} sessions={billable} invoice={dialog.invoice} onClose={() => setDialog(null)} />}
    </section>
  );
}

export default function ClientsPage() {
  const { openQuickAdd } = useOutletContext();
  const clients = useClients();
  const [selectedId, setSelectedId] = useState(null);
  const list = clients.data || [];
  const selected = list.find((c) => c.id === selectedId) || list[0];

  return (
    <div className="clients">
      <header className="page-head">
        <div>
          <h1 className="page-head__title">
            Your <em>clients.</em>
          </h1>
        </div>
      </header>

      <div className="clients__grid">
        <section className="card clients__list" aria-label="Clients">
          <AddClient onAdded={setSelectedId} />
          {clients.isPending ? (
            <div className="stack">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} height={44} radius={12} />
              ))}
            </div>
          ) : clients.isError ? (
            <ErrorState error={clients.error} onRetry={clients.refetch} />
          ) : list.length === 0 ? (
            <EmptyState icon={Users} title="No clients yet">
              Add one above, or log a session and create the client there.
            </EmptyState>
          ) : (
            <ul className="client-list">
              {list.map((c) => (
                <li key={c.id}>
                  <button type="button" className="client-list__item tide-row" aria-current={selected?.id === c.id ? 'true' : undefined} onClick={() => setSelectedId(c.id)}>
                    <RowTide seed={c.id} />
                    <span className="avatar avatar--initials client-list__avatar" aria-hidden="true">
                      {c.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0]?.toUpperCase())
                        .join('')}
                    </span>
                    <span className="client-list__name tide-flip">{c.name}</span>
                    <span className="mono">{c._count?.consultations ?? 0}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {selected && <Sessions key={selected.id} client={selected} onLogSession={() => openQuickAdd('CONSULTATION')} />}
      </div>
    </div>
  );
}
