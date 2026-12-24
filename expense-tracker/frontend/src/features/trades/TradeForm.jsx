import { useId, useState } from 'react';
import Button from '../../components/ui/Button';
import Field from '../../components/ui/Field';
import { errorMessage, fieldErrors } from '../../api/client';
import { formatINR, rupeesToPaise, rupeesToPaiseOrZero } from '../../lib/money';
import { dateInputToIso, todayInputValue } from '../../lib/dates';
import { KINDS, formatUnits, unitsToMilli } from '../../lib/trades';
import { useTradeMutations } from './useTrades';
import '../quick-add/forms.css';

// F10: one buy or sale, typed by hand. The server checks everything again. Mounted only while open, so it starts fresh.
export default function TradeForm({ holdings, start, onDone }) {
  const { create } = useTradeMutations();
  const listId = useId();
  const held = holdings.filter((h) => h.heldMilli > 0);
  const [form, setForm] = useState(() => ({
    side: start.side ?? 'BUY',
    name: start.holding?.name ?? '',
    holdingId: start.holding?.id ?? held[0]?.id ?? '',
    kind: 'STOCK',
    units: '',
    price: '',
    charges: '',
    date: todayInputValue(),
  }));
  const [errors, setErrors] = useState({});
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const selling = form.side === 'SELL';
  const known = holdings.find((h) => h.name.toLowerCase() === form.name.trim().toLowerCase());
  const from = held.find((h) => h.id === form.holdingId);
  const quantityMilli = unitsToMilli(form.units);
  const pricePaise = rupeesToPaise(form.price);
  const chargesPaise = rupeesToPaiseOrZero(form.charges);
  const amountPaise = quantityMilli && pricePaise ? Math.round((quantityMilli * pricePaise) / 1000) : null;

  function submit(e) {
    e.preventDefault();
    const next = {};
    if (!selling && !form.name.trim()) next.name = 'What did you buy?';
    if (!quantityMilli) next.quantityMilli = 'Enter how many, e.g. 10 or 12.345';
    if (!pricePaise) next.pricePaise = 'Enter the price of one, e.g. 820.50';
    if (chargesPaise === null) next.chargesPaise = 'Enter an amount like 20, or leave it empty';
    if (!form.date) next.date = 'Pick the date';
    setErrors(next);
    if (Object.keys(next).length) return;
    create.mutate(
      {
        side: form.side,
        ...(selling ? { holdingId: form.holdingId } : { name: form.name.trim(), kind: form.kind }),
        quantityMilli,
        pricePaise,
        chargesPaise,
        date: dateInputToIso(form.date),
      },
      { onSuccess: onDone, onError: (err) => setErrors(fieldErrors(err)) },
    );
  }

  const formError = create.isError && !Object.keys(fieldErrors(create.error)).length ? errorMessage(create.error) : null;
  const input = (name, props) => (fieldProps) => <input {...fieldProps} className="input num" value={form[name]} onChange={set(name)} {...props} />;

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="chips" role="group" aria-label="Bought or sold">
        {[['BUY', 'I bought'], ['SELL', 'I sold']].map(([side, label]) => (
          <button key={side} type="button" className="chip-btn" aria-pressed={form.side === side} disabled={side === 'SELL' && !held.length} onClick={() => setForm((f) => ({ ...f, side }))}>
            {label}
          </button>
        ))}
      </div>
      {selling ? (
        <Field label="What" error={errors.holdingId} hint={from && `You hold ${formatUnits(from.heldMilli)}`}>
          {(props) => (
            <select {...props} className="input" value={form.holdingId} onChange={set('holdingId')}>
              {held.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : (
        <>
          <Field label="What" error={errors.name} hint={known && 'Adds to the one you have'}>
            {input('name', { className: 'input', maxLength: 60, placeholder: 'A share, a fund, gold…', list: listId, autoComplete: 'off' })}
          </Field>
          <datalist id={listId}>
            {holdings.map((h) => (
              <option key={h.id} value={h.name} />
            ))}
          </datalist>
          {!known && (
            <div className="chips" role="group" aria-label="Kind">
              {Object.entries(KINDS).map(([kind, label]) => (
                <button key={kind} type="button" className="chip-btn" aria-pressed={form.kind === kind} onClick={() => setForm((f) => ({ ...f, kind }))}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <div className="form__row">
        <Field label="How many" error={errors.quantityMilli}>
          {input('units', { inputMode: 'decimal', placeholder: '10' })}
        </Field>
        <Field label="Price of one, ₹" error={errors.pricePaise}>
          {input('price', { inputMode: 'decimal', placeholder: '820.50' })}
        </Field>
      </div>
      <div className="form__row">
        <Field label="Charges, ₹" error={errors.chargesPaise} hint="Brokerage and taxes, if you know them">
          {input('charges', { inputMode: 'decimal', placeholder: '0' })}
        </Field>
        <Field label="Date" error={errors.date}>
          {input('date', { type: 'date', max: todayInputValue() })}
        </Field>
      </div>
      <p className="trade-sum" role="status">
        {amountPaise && chargesPaise !== null && (
          <>
            <b className="num">{formatINR(selling ? amountPaise - chargesPaise : amountPaise + chargesPaise)}</b> {selling ? 'comes back to you' : 'put in'}
          </>
        )}
      </p>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <Button type="submit" loading={create.isPending} className="form__submit">
        {selling ? 'Add sale' : 'Add buy'}
      </Button>
    </form>
  );
}
