import { useState } from 'react';
import Button from '../../components/ui/Button';
import Field from '../../components/ui/Field';
import { errorMessage, fieldErrors } from '../../api/client';
import { formatDay } from '../../lib/dates';
import { formatINR, paiseToInput, rupeesToPaise } from '../../lib/money';
import { formatUnits, percentOf, roundINR, signedINR } from '../../lib/trades';
import { useTradeMutations } from './useTrades';

const loss = (paise) => (paise < 0 ? 'num is-loss' : 'num');

/** One holding: its numbers, today's price, and buying more or selling. */
export default function HoldingDetail({ holding: h, onTrade, onDone }) {
  const { setPrice } = useTradeMutations();
  const [price, setPriceText] = useState(paiseToInput(h.pricePaise));
  const [error, setError] = useState(null);
  const gain = h.valuePaise - h.investedPaise;

  function submit(e) {
    e.preventDefault();
    const pricePaise = rupeesToPaise(price);
    setError(pricePaise ? null : 'Enter the price of one, e.g. 820.50');
    if (!pricePaise) return;
    setPrice.mutate({ id: h.id, pricePaise }, { onSuccess: onDone, onError: (err) => setError(fieldErrors(err).pricePaise ?? errorMessage(err)) });
  }

  return (
    <div className="holding">
      <dl className="loan__facts holding__facts">
        {h.heldMilli > 0 && (
          <>
            <div>
              <dt>You hold</dt>
              <dd className="num">{formatUnits(h.heldMilli)}</dd>
            </div>
            <div>
              <dt>Average cost</dt>
              <dd className="num">{formatINR(Math.round((h.investedPaise * 1000) / h.heldMilli))}</dd>
            </div>
            <div>
              <dt>Worth now</dt>
              <dd className="num">{roundINR(h.valuePaise)}</dd>
            </div>
            <div>
              <dt>{gain < 0 ? 'Down by' : 'Up by'}</dt>
              <dd className={loss(gain)}>
                {signedINR(gain)} <small>{percentOf(gain, h.investedPaise)}</small>
              </dd>
            </div>
          </>
        )}
        {h.sold && (
          <div>
            <dt>{h.bookedPaise < 0 ? 'Booked loss' : 'Booked profit'}</dt>
            <dd className={loss(h.bookedPaise)}>{signedINR(h.bookedPaise)}</dd>
          </div>
        )}
      </dl>
      {h.heldMilli > 0 && (
        <form className="form" onSubmit={submit} noValidate>
          <Field label="Price of one today, ₹" error={error} hint={`Last set ${formatDay(h.pricedAt)}. Copy it from your broker’s app.`}>
            {(props) => <input {...props} className="input num" inputMode="decimal" value={price} onChange={(e) => setPriceText(e.target.value)} />}
          </Field>
          <Button type="submit" loading={setPrice.isPending}>
            Save price
          </Button>
        </form>
      )}
      <div className="holding__actions">
        <Button variant="secondary" onClick={() => onTrade({ side: 'BUY', holding: h })}>
          Buy more
        </Button>
        {h.heldMilli > 0 && (
          <Button variant="secondary" onClick={() => onTrade({ side: 'SELL', holding: h })}>
            Sell
          </Button>
        )}
      </div>
    </div>
  );
}
