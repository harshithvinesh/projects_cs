import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { keys, transactionsApi } from '../../api';
import { useRoles } from '../../app/useRoles';
import { isWork } from '../../lib/work';
import { SidePicker } from '../transactions/SideSwitch';
import { useCategories } from './useCategories';
import { errorMessage, fieldErrors } from '../../api/client';
import Button from '../../components/ui/Button';
import Field from '../../components/ui/Field';
import { rupeesToPaise } from '../../lib/money';
import { dateInputToIso, todayInputValue } from '../../lib/dates';
import './forms.css';
import { celebrate } from '../../lib/celebrate';
import { printReceipt } from '../../lib/receipt';

const METHODS = [
  ['UPI', 'UPI'],
  ['CARD', 'Card'],
  ['CASH', 'Cash'],
  ['NETBANKING', 'Net banking'],
  ['OTHER', 'Other'],
];

// type: 'EXPENSE' | 'INCOME'
export default function TransactionForm({ type, onDone }) {
  const queryClient = useQueryClient();
  const categories = useCategories();
  const { clients } = useRoles();
  const [form, setForm] = useState({ amount: '', title: '', categoryId: '', date: todayInputValue(), method: 'UPI', business: null });
  const [errors, setErrors] = useState({});

  const save = useMutation({
    mutationFn: transactionsApi.create,
    onSuccess: (res, body) => {
      celebrate();
      queryClient.invalidateQueries({ queryKey: keys.dashboard });
      queryClient.invalidateQueries({ queryKey: keys.transactions });
      onDone();
      printReceipt({
        kind: type,
        id: res?.data?.id,
        title: body.title,
        category: options.find((c) => c.id === body.categoryId)?.name,
        method: body.method,
        date: body.date,
        amountPaise: body.amountPaise,
      });
    },
    onError: (error) => setErrors(fieldErrors(error)),
  });

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const options = (categories.data || []).filter((c) => c.kind === type);

  // Work or personal (F16): the category's side until you pick one.
  const work = isWork({ type, business: form.business, category: options.find((c) => c.id === form.categoryId) });

  function submit(e) {
    e.preventDefault();
    const amountPaise = rupeesToPaise(form.amount);
    const next = {};
    if (!amountPaise) next.amountPaise = 'Enter an amount like 250 or 1,299.50';
    if (!form.title.trim()) next.title = type === 'EXPENSE' ? 'What did you buy?' : 'Where is this money from?';
    if (!form.date) next.date = 'Pick a date';
    setErrors(next);
    if (Object.keys(next).length) return;

    save.mutate({
      type,
      amountPaise,
      title: form.title.trim(),
      date: dateInputToIso(form.date),
      method: form.method,
      ...(form.business !== null && { business: form.business }),
      ...(form.categoryId && { categoryId: form.categoryId }),
    });
  }

  const formError = save.isError && !Object.keys(fieldErrors(save.error)).length ? errorMessage(save.error) : null;

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="Amount" error={errors.amountPaise}>
        {(props) => (
          <div className="input-prefix">
            <span aria-hidden="true">₹</span>
            <input
              {...props}
              className="input input--amount num"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={form.amount}
              onChange={set('amount')}
              autoFocus
            />
          </div>
        )}
      </Field>

      <Field label={type === 'EXPENSE' ? 'What was it?' : 'From'} error={errors.title}>
        {(props) => (
          <input
            {...props}
            className="input"
            maxLength={120}
            placeholder={type === 'EXPENSE' ? 'e.g. Swiggy lunch' : 'e.g. Freelance project'}
            value={form.title}
            onChange={set('title')}
          />
        )}
      </Field>

      <div className="form__row">
        <Field label="Category" error={errors.categoryId}>
          {(props) => (
            <select {...props} className="input" value={form.categoryId} onChange={set('categoryId')}>
              <option value="">{categories.isPending ? 'Loading…' : 'Choose later'}</option>
              {options.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Paid by" error={errors.method}>
          {(props) => (
            <select {...props} className="input" value={form.method} onChange={set('method')}>
              {METHODS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>

      {type === 'EXPENSE' && clients && (
        <div className="field">
          <span className="field__label">For</span>
          <SidePicker label="This expense" work={work} onChange={(business) => setForm((f) => ({ ...f, business }))} />
        </div>
      )}

      <Field label="Date" error={errors.date}>
        {(props) => (
          <input {...props} type="date" className="input" max={todayInputValue()} value={form.date} onChange={set('date')} />
        )}
      </Field>

      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}

      <Button type="submit" loading={save.isPending} className="form__submit">
        {type === 'EXPENSE' ? 'Save expense' : 'Save income'}
      </Button>
    </form>
  );
}
