import { useState } from 'react';
import { Plus, Sprout, Trash2 } from 'lucide-react';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Modal from '../../components/ui/Modal';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { errorMessage } from '../../api/client';
import { formatDay, fyLabel } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { KINDS, formatUnits, mixOf, percentOf, roundINR, signedINR } from '../../lib/trades';
import HoldingDetail from './HoldingDetail';
import TradeArt from './TradeArt';
import TradeForm from './TradeForm';
import { FruitIcon } from './fruit';
import { useTradeMutations, useTrades } from './useTrades';
import '../analytics/analytics.css';
import '../dashboard/loans.css';
import './trades.css';

// F10 Trades (demo: docs/design/mood-demos/investor.html): what you hold, what it made, and every buy and sale.
const FIRST = 10;
const loss = (paise) => (paise < 0 ? 'num is-loss' : 'num');
const namesOf = (rows) => rows.map((h) => h.name).join(', ') || 'nothing';

function Summary({ holdings, totals, onPick }) {
  const gain = totals.valuePaise - totals.investedPaise;
  const held = holdings.filter((h) => h.heldMilli > 0);
  const sold = holdings.filter((h) => h.sold);
  return (
    <Card className="trades-hero" label="What your money made">
      <div>
        <TradeArt
          holdings={holdings}
          onPick={onPick}
          label={`A fruit tree holding ${namesOf(held)}, and a basket with what you sold: ${namesOf(sold)}`}
        />
        <p className="trades-key">Bigger fruit is worth more. Coloured in is up, bare is down. The basket is what you sold.</p>
      </div>
      <div>
        <p className="loan__left">
          <span className="num">{roundINR(totals.valuePaise)}</span> <em>worth now</em>
        </p>
        <dl className="loan__facts trades-facts">
          <div>
            <dt>Put in</dt>
            <dd className="num">{roundINR(totals.investedPaise)}</dd>
          </div>
          <div>
            <dt>{gain < 0 ? 'Down by, if you sold today' : 'Up by, if you sold today'}</dt>
            <dd className={loss(gain)}>
              {signedINR(gain)} <small>{percentOf(gain, totals.investedPaise)}</small>
            </dd>
          </div>
          <div>
            <dt>Booked in {fyLabel(totals.fy)}</dt>
            <dd className={loss(totals.bookedFyPaise)}>{signedINR(totals.bookedFyPaise)}</dd>
          </div>
          <div>
            <dt>Booked in all</dt>
            <dd className={loss(totals.bookedPaise)}>{signedINR(totals.bookedPaise)}</dd>
          </div>
        </dl>
        <ul className="trades-mix" aria-label="What your money is in">
          {mixOf(held).map((m) => (
            <li key={m.kind}>
              <FruitIcon kind={m.kind} />
              {KINDS[m.kind]} <b className="num">{m.share}%</b>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function Holdings({ holdings, onPick }) {
  const held = holdings.filter((h) => h.heldMilli > 0);
  return (
    <Card
      label="Holdings"
      title={
        <>
          What you <em>hold</em>
        </>
      }
    >
      {held.length ? (
        <ul className="trades-list">
          {held.map((h) => {
            const gain = h.valuePaise - h.investedPaise;
            return (
              <li key={h.id}>
                <button type="button" className="trades-row" onClick={() => onPick(h)}>
                  <FruitIcon kind={h.kind} ripe={gain >= 0} />
                  <span className="trades-row__main">
                    {h.name}
                    <small className="num">
                      {formatUnits(h.heldMilli)} at {formatINR(h.pricePaise)} on {formatDay(h.pricedAt)}
                    </small>
                  </span>
                  <span className="trades-row__end num">
                    {roundINR(h.valuePaise)}
                    <small className={loss(gain)}>
                      {signedINR(gain)} · {percentOf(gain, h.investedPaise)}
                    </small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="field__hint">You’ve sold everything. Your past trades are below.</p>
      )}
    </Card>
  );
}

function History({ trades }) {
  const { remove } = useTradeMutations();
  const [all, setAll] = useState(false);
  const [asking, setAsking] = useState(null); // the trade whose delete is being confirmed
  const close = () => {
    remove.reset();
    setAsking(null);
  };
  return (
    <Card
      label="Trade history"
      title={
        <>
          Every <em>trade</em>
        </>
      }
    >
      <ul className="trades-list">
        {(all ? trades : trades.slice(0, FIRST)).map((t) => (
          <li key={t.id} className="trades-row">
            <span className="trades-row__main">
              {t.side === 'BUY' ? 'Bought' : 'Sold'} {t.name}
              <small className="num">
                {formatDay(t.date)} · {formatUnits(t.quantityMilli)} at {formatINR(t.pricePaise)}
              </small>
            </span>
            <span className="trades-row__end num">
              {roundINR(t.amountPaise)}
              {t.bookedPaise !== null && <small className={loss(t.bookedPaise)}>{signedINR(t.bookedPaise)} booked</small>}
            </span>
            <button type="button" className="icon-btn icon-btn--sm" aria-label={`Delete: ${t.side === 'BUY' ? 'bought' : 'sold'} ${t.name}, ${formatDay(t.date)}`} onClick={() => setAsking(t)}>
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>
      {!all && trades.length > FIRST && (
        <Button variant="secondary" size="sm" className="trades-more" onClick={() => setAll(true)}>
          Show all {trades.length}
        </Button>
      )}
      <Modal open={Boolean(asking)} onClose={close} title="Delete this trade?">
        {asking && (
          <>
            <p className="trades-ask">
              {asking.side === 'BUY' ? 'Bought' : 'Sold'} {formatUnits(asking.quantityMilli)} {asking.name} on {formatDay(asking.date)}. Your profit is worked out again without it. This can’t be undone.
            </p>
            {remove.isError && (
              <p className="form-error" role="alert">
                {errorMessage(remove.error)}
              </p>
            )}
            <div className="settings-actions">
              <Button variant="ghost" size="sm" onClick={close}>
                Keep it
              </Button>
              <Button variant="danger" size="sm" loading={remove.isPending} onClick={() => remove.mutate(asking.id, { onSuccess: close })}>
                Delete
              </Button>
            </div>
          </>
        )}
      </Modal>
    </Card>
  );
}

export default function TradesPage() {
  const book = useTrades();
  const [adding, setAdding] = useState(null); // { side?, holding? } while the form is open
  const [picked, setPicked] = useState(null);
  const soldIds = new Set(book.data?.trades.filter((t) => t.side === 'SELL').map((t) => t.holdingId));
  const holdings = (book.data?.holdings ?? []).map((h) => ({ ...h, sold: soldIds.has(h.id) }));

  const add = (start) => {
    setPicked(null);
    setAdding(start);
  };
  const addButton = (
    <Button icon={Plus} onClick={() => add({})} disabled={!book.data}>
      Add a trade
    </Button>
  );

  return (
    <div className="trades">
      <div className="an-title">
        <div>
          <h1 className="an-title__h">
            How your money is <em>doing</em>
          </h1>
          <p className="an-title__sub">You type the trades and prices. They stay out of Transactions, so a buy never counts as spending.</p>
        </div>
        {holdings.length > 0 && addButton}
      </div>

      {book.isError ? (
        <ErrorState error={book.error} onRetry={book.refetch} />
      ) : book.isPending ? (
        <>
          <Skeleton height={320} radius={22} />
          <Skeleton height={220} radius={22} />
        </>
      ) : !holdings.length ? (
        <Card>
          <EmptyState icon={Sprout} title="No trades yet" action={addButton}>
            Add your first buy: a share, a fund or gold. Your tree grows from there.
          </EmptyState>
        </Card>
      ) : (
        <>
          <Summary holdings={holdings} totals={book.data.totals} onPick={setPicked} />
          <div className="trades-cols">
            <Holdings holdings={holdings} onPick={setPicked} />
            <History trades={book.data.trades} />
          </div>
        </>
      )}

      <Modal open={Boolean(adding)} onClose={() => setAdding(null)} title="Add a trade">
        {adding && <TradeForm holdings={holdings} start={adding} onDone={() => setAdding(null)} />}
      </Modal>
      <Modal open={Boolean(picked)} onClose={() => setPicked(null)} title={picked?.name}>
        {picked && <HoldingDetail holding={picked} onTrade={add} onDone={() => setPicked(null)} />}
      </Modal>
    </div>
  );
}
