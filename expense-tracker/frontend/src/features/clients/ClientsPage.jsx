import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { BriefcaseBusiness, Plus, Users } from 'lucide-react';
import { errorMessage } from '../../api/client';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR } from '../../lib/money';
import { daysAgo, formatDay } from '../../lib/dates';
import { useSetConsultationStatus } from '../dashboard/useDashboard';
import { useClients, useClientSessions, useCreateClient } from './useClients';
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

function Sessions({ client, onLogSession }) {
  const sessions = useClientSessions(client.id);
  const setStatus = useSetConsultationStatus();
  const rows = sessions.data || [];
  const sum = (status) => rows.filter((s) => s.status === status).reduce((t, s) => t + s.feePaise, 0);

  return (
    <section className="card client-detail" aria-label={`Sessions with ${client.name}`}>
      <header className="client-detail__head">
        <div>
          <p className="mono">Client / {rows.length} session{rows.length === 1 ? '' : 's'}</p>
          <h2 className="client-detail__name">{client.name}</h2>
        </div>
        <button type="button" className="btn btn--secondary btn--sm" onClick={onLogSession} aria-label="Log a session">
          <BriefcaseBusiness size={16} aria-hidden="true" />
          <span>Log a session</span>
        </button>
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
          <p className="mono">Clients / {list.length}</p>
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
                  <button type="button" className="client-list__item" aria-current={selected?.id === c.id ? 'true' : undefined} onClick={() => setSelectedId(c.id)}>
                    <span className="avatar avatar--initials client-list__avatar" aria-hidden="true">
                      {c.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0]?.toUpperCase())
                        .join('')}
                    </span>
                    <span className="client-list__name">{c.name}</span>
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
