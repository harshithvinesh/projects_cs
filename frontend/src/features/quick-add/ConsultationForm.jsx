import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { clientsApi, consultationsApi, keys } from '../../api';
import { errorMessage, fieldErrors } from '../../api/client';
import Button from '../../components/ui/Button';
import Field from '../../components/ui/Field';
import { rupeesToPaise } from '../../lib/money';
import { dateInputToIso, todayInputValue } from '../../lib/dates';
import './forms.css';

const NEW_CLIENT = '__new__';

export default function ConsultationForm({ onDone }) {
  const queryClient = useQueryClient();
  const clients = useQuery({ queryKey: keys.clients, queryFn: async () => (await clientsApi.list()).data });
  const [form, setForm] = useState({ clientId: '', newClient: '', fee: '', date: todayInputValue(), paid: true });
  const [errors, setErrors] = useState({});

  const noClients = clients.isSuccess && clients.data.length === 0;
  const isNew = form.clientId === NEW_CLIENT || noClients;

  const save = useMutation({
    mutationFn: async ({ clientName, ...consultation }) => {
      let { clientId } = consultation;
      if (clientName) clientId = (await clientsApi.create({ name: clientName })).data.id;
      return consultationsApi.create({ ...consultation, clientId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.dashboard });
      queryClient.invalidateQueries({ queryKey: keys.clients });
      queryClient.invalidateQueries({ queryKey: keys.transactions });
      onDone();
    },
    onError: (error) => {
      const fields = fieldErrors(error);
      if (error?.response?.status === 409) fields.newClient = 'You already have a client with this name';
      setErrors(fields);
    },
  });

  const set = (name) => (e) =>
    setForm((f) => ({ ...f, [name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  function submit(e) {
    e.preventDefault();
    const feePaise = rupeesToPaise(form.fee);
    const next = {};
    if (isNew && !form.newClient.trim()) next.newClient = 'Enter the client’s name';
    if (!isNew && !form.clientId) next.clientId = 'Choose a client';
    if (!feePaise) next.feePaise = 'Enter the fee, e.g. 2500';
    setErrors(next);
    if (Object.keys(next).length) return;

    save.mutate({
      clientId: isNew ? undefined : form.clientId,
      clientName: isNew ? form.newClient.trim() : undefined,
      date: dateInputToIso(form.date),
      feePaise,
      status: form.paid ? 'PAID' : 'UNPAID',
    });
  }

  const formError =
    save.isError && save.error?.response?.status !== 409 && !Object.keys(fieldErrors(save.error)).length
      ? errorMessage(save.error)
      : null;

  return (
    <form className="form" onSubmit={submit} noValidate>
      {!noClients && (
        <Field label="Client" error={errors.clientId}>
          {(props) => (
            <select {...props} className="input" value={form.clientId} onChange={set('clientId')} autoFocus>
              <option value="">{clients.isPending ? 'Loading…' : 'Choose a client'}</option>
              {(clients.data || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value={NEW_CLIENT}>+ New client</option>
            </select>
          )}
        </Field>
      )}

      {isNew && (
        <Field label="New client’s name" error={errors.newClient} hint={noClients ? 'Your first client!' : undefined}>
          {(props) => (
            <input
              {...props}
              className="input"
              maxLength={80}
              placeholder="e.g. Ravi Kumar"
              value={form.newClient}
              onChange={set('newClient')}
              autoFocus
            />
          )}
        </Field>
      )}

      <div className="form__row">
        <Field label="Fee" error={errors.feePaise}>
          {(props) => (
            <div className="input-prefix">
              <span aria-hidden="true">₹</span>
              <input
                {...props}
                className="input num"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={form.fee}
                onChange={set('fee')}
              />
            </div>
          )}
        </Field>
        <Field label="Date" error={errors.date}>
          {(props) => <input {...props} type="date" className="input" value={form.date} onChange={set('date')} />}
        </Field>
      </div>

      <label className="check">
        <input type="checkbox" checked={form.paid} onChange={set('paid')} />
        <span>Already paid — add it to my earnings</span>
      </label>

      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}

      <Button type="submit" loading={save.isPending} className="form__submit">
        Save session
      </Button>
    </form>
  );
}
