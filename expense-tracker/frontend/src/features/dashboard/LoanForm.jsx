import { useState } from 'react';
import Button from '../../components/ui/Button';
import Field from '../../components/ui/Field';
import { errorMessage, fieldErrors } from '../../api/client';
import { formatINR, percentToBp, rupeesToPaise } from '../../lib/money';
import { todayInputValue } from '../../lib/dates';
import { emiFor, interestOf, schedule } from '../../lib/loan';
import { useLoanMutations } from './useDues';
import { THINGS } from './loanScenes';
import '../quick-add/forms.css';
import './loans.css';

const MIN_PAISE = 100_000;
const MAX_PAISE = 2_000_000_000;
const whole = (text) => (/^\d+$/.test(text.trim()) ? Number(text) : null);

// F32: a loan you're paying off. The server checks everything again. Mounted only while open, so it starts fresh.
export default function LoanForm({ onDone }) {
  const { create } = useLoanMutations();
  const [form, setForm] = useState(() => ({ kind: 'LAPTOP', name: 'Laptop', amount: '', rate: '', months: '', paid: '0', emi: '', due: todayInputValue() }));
  const [errors, setErrors] = useState({});
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  // Picking a picture fills in the name too, unless you typed your own.
  const pick = (kind) =>
    setForm((f) => ({ ...f, kind, name: f.name && f.name !== THINGS[f.kind].name ? f.name : kind === 'OTHER' ? '' : THINGS[kind].name }));

  const amountPaise = rupeesToPaise(form.amount);
  const rateBp = percentToBp(form.rate);
  const months = whole(form.months);
  const paid = whole(form.paid || '0');
  const bankEmi = form.emi.trim() ? rupeesToPaise(form.emi) : undefined;
  const ready = amountPaise >= MIN_PAISE && amountPaise <= MAX_PAISE && rateBp !== null && months >= 1 && months <= 360;
  const emiPaise = ready ? (bankEmi ?? emiFor(amountPaise, rateBp, months)) : null;
  const interest = ready ? interestOf(schedule({ amountPaise, rateBp, months, emiPaise })) : 0;

  function submit(e) {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = 'What is it for? e.g. Laptop';
    if (!(amountPaise >= MIN_PAISE && amountPaise <= MAX_PAISE)) next.amountPaise = 'Enter an amount from ₹1,000 to ₹2 crore';
    if (rateBp === null) next.rateBp = 'Enter 0 to 50, like 10.5';
    if (!(months >= 1 && months <= 360)) next.months = 'Enter 1 to 360 months';
    if (paid === null || (months && paid >= months)) next.paid = 'Should be less than the months';
    if (bankEmi === null) next.emiPaise = 'Enter an amount like 5387';
    if (!form.due) next.dueDate = 'Pick the date of your next EMI';
    setErrors(next);
    if (Object.keys(next).length) return;
    create.mutate(
      // Due dates are calendar days: store them at noon IST so they never slip a day.
      { name: form.name.trim(), kind: form.kind, amountPaise, rateBp, months, paid, emiPaise: bankEmi, dueDate: new Date(`${form.due}T12:00:00+05:30`).toISOString() },
      { onSuccess: onDone, onError: (err) => setErrors(fieldErrors(err)) },
    );
  }

  const formError = create.isError && !Object.keys(fieldErrors(create.error)).length ? errorMessage(create.error) : null;
  const input = (name, props) => (fieldProps) => <input {...fieldProps} className="input num" value={form[name]} onChange={set(name)} {...props} />;

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="loan-kinds" role="group" aria-label="What did you buy?">
        {Object.entries(THINGS).map(([kind, { name }]) => (
          <button key={kind} type="button" className="chip-btn" aria-pressed={form.kind === kind} onClick={() => pick(kind)}>
            {name}
          </button>
        ))}
      </div>
      <Field label="Name" error={errors.name}>
        {input('name', { className: 'input', maxLength: 40, placeholder: 'Laptop, sofa, course fees…' })}
      </Field>
      <Field label="Loan amount" error={errors.amountPaise}>
        {(props) => (
          <div className="input-prefix">
            <span aria-hidden="true">₹</span>
            <input {...props} className="input input--amount num" inputMode="decimal" placeholder="0" value={form.amount} onChange={set('amount')} />
          </div>
        )}
      </Field>
      <div className="form__row">
        <Field label="Interest, % a year" error={errors.rateBp}>
          {input('rate', { inputMode: 'decimal', placeholder: '0 for no-cost EMI' })}
        </Field>
        <Field label="Months in all" error={errors.months}>
          {input('months', { inputMode: 'numeric', placeholder: '12' })}
        </Field>
      </div>
      <div className="form__row">
        <Field label="EMIs already paid" error={errors.paid} hint="These aren’t added to your expenses">
          {input('paid', { inputMode: 'numeric' })}
        </Field>
        <Field label="Next EMI on" error={errors.dueDate}>
          {input('due', { type: 'date' })}
        </Field>
      </div>
      <Field label="Bank’s EMI, if different" error={errors.emiPaise}>
        {input('emi', { inputMode: 'decimal', placeholder: ready ? String(emiFor(amountPaise, rateBp, months) / 100) : 'Leave empty if you’re not sure' })}
      </Field>
      <p className="loan-sum" role="status">
        {emiPaise && (
          <>
            <b className="num">{formatINR(emiPaise)}</b> a month,{' '}
            {interest > 0 ? (
              <>
                <b className="num">{formatINR(Math.round(interest / 100) * 100)}</b> interest in all
              </>
            ) : (
              'no interest'
            )}
          </>
        )}
      </p>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <Button type="submit" loading={create.isPending} className="form__submit">
        Add loan
      </Button>
    </form>
  );
}
