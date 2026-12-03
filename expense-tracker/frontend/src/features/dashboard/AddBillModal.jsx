import { useState } from 'react';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import Field from '../../components/ui/Field';
import { errorMessage, fieldErrors } from '../../api/client';
import { rupeesToPaise } from '../../lib/money';
import { todayInputValue } from '../../lib/dates';
import { useCreateBill } from './useDues';
import '../quick-add/forms.css';


// F18: a bill you pay on a date, once or every month. Mounted only while open, so it starts fresh.
function BillForm({ onDone }) {
  const create = useCreateBill();
  const [form, setForm] = useState(() => ({ title: '', amount: '', due: todayInputValue(), repeat: 'MONTHLY' }));
  const [errors, setErrors] = useState({});
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  function submit(e) {
    e.preventDefault();
    const amountPaise = rupeesToPaise(form.amount);
    const next = {};
    if (!form.title.trim()) next.title = 'What is this bill? e.g. Rent';
    if (!amountPaise) next.amountPaise = 'Enter an amount like 18000';
    if (!form.due) next.dueDate = 'Pick the date it is due';
    setErrors(next);
    if (Object.keys(next).length) return;
    create.mutate(
      // Due dates are calendar days: store them at noon IST so they never slip a day.
      { title: form.title.trim(), amountPaise, dueDate: new Date(`${form.due}T12:00:00+05:30`).toISOString(), repeat: form.repeat },
      { onSuccess: onDone, onError: (err) => setErrors(fieldErrors(err)) },
    );
  }

  const formError = create.isError && !Object.keys(fieldErrors(create.error)).length ? errorMessage(create.error) : null;

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="What is it" error={errors.title}>
        {(props) => <input {...props} className="input" placeholder="Rent, phone recharge…" value={form.title} onChange={set('title')} maxLength={80} />}
      </Field>
      <Field label="Amount" error={errors.amountPaise}>
        {(props) => (
          <div className="input-prefix">
            <span aria-hidden="true">₹</span>
            <input {...props} className="input input--amount num" inputMode="decimal" placeholder="0" value={form.amount} onChange={set('amount')} />
          </div>
        )}
      </Field>
      <div className="form__row">
        <Field label="Due on" error={errors.dueDate}>
          {(props) => <input {...props} type="date" className="input" value={form.due} onChange={set('due')} />}
        </Field>
        <Field label="Repeats">
          {(props) => (
            <select {...props} className="input" value={form.repeat} onChange={set('repeat')}>
              <option value="MONTHLY">Every month</option>
              <option value="NONE">Just once</option>
            </select>
          )}
        </Field>
      </div>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <Button type="submit" loading={create.isPending} className="form__submit">
        Add bill
      </Button>
    </form>
  );
}

export default function AddBillModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Add a bill">
      <BillForm onDone={onClose} />
    </Modal>
  );
}
