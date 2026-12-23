import { useEffect, useRef, useState } from 'react';
import { HandCoins, Plus } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { errorMessage } from '../../api/client';
import { formatINR, rupeesToPaise } from '../../lib/money';
import { daysUntil, dueLabel, formatDay } from '../../lib/dates';
import { interestOf, monthsFrom, schedule } from '../../lib/loan';
import { useLoanMutations, useLoans, useToggleBillPaid } from './useDues';
import LoanArt from './LoanArt';
import LoanForm from './LoanForm';
import './loans.css';

// F32 Loans (demo: docs/design/mood-demos/loans.html): the thing you're buying on EMI, inked as it becomes yours.
// The EMI is a bill, so paying it here or under You pay is the same thing.
const rupees = (paise) => formatINR(Math.round(paise / 100) * 100);
const what = (loan) => (loan.kind === 'OTHER' ? 'it' : `your ${loan.kind.toLowerCase()}`);
const finished = (loan) => loan.paid === loan.months;
const leftOf = (loan, rows) => (loan.paid ? rows[loan.paid - 1].left : loan.amountPaise);
// The month of EMI number `i`. The bill's due date is the next EMI's, or the last one's once all are paid.
const monthOf = (loan, i) => monthsFrom(loan.bill.dueDate, i - Math.min(loan.paid, loan.months - 1));

function EveryMonth({ loan, rows }) {
  return (
    <div className="loan-months" tabIndex={0} role="region" aria-label="Every month">
      <table className="num">
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">You pay</th>
            <th scope="col">Interest</th>
            <th scope="col">Left</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={i < loan.paid ? 'is-paid' : i === loan.paid ? 'is-next' : ''}>
              <td>
                {monthOf(loan, i)}
                {i < loan.paid && <span className="visually-hidden"> (paid)</span>}
              </td>
              <td>{rupees(r.pay)}</td>
              <td>{rupees(r.interest)}</td>
              <td>{rupees(r.left)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const HOW = { once: 'Once, now', monthly: 'Every month' };

/** Only a calculator: nothing is saved. */
function PayExtra({ loan, rows }) {
  const [how, setHow] = useState('once');
  const [text, setText] = useState('');
  const left = leftOf(loan, rows);
  const max = Math.ceil((how === 'once' ? left : Math.min(left, loan.emiPaise * 2)) / 100);
  const step = max > 200000 ? 1000 : max > 20000 ? 500 : 100;
  const extra = Math.min(rupeesToPaise(text) ?? 0, left);
  const more = schedule(loan, { from: loan.paid, [how]: extra });
  const sooner = rows.length - more.length;
  const saves = interestOf(rows, loan.paid) - interestOf(more, loan.paid);
  const share = 1 - left / loan.amountPaise;

  return (
    <div className="loan-extra">
      <LoanArt kind={loan.kind} share={share} preview={how === 'once' ? share + extra / loan.amountPaise : share} label={`What paying extra does to ${what(loan)}`} />
      <div className="loan-kinds" role="group" aria-label="How often">
        {Object.entries(HOW).map(([id, name]) => (
          <button
            key={id}
            type="button"
            className="chip-btn"
            aria-pressed={how === id}
            onClick={() => {
              setHow(id);
              setText('');
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="loan-extra__amount">
        <input type="range" min={0} max={max} step={step} value={extra / 100} onChange={(e) => setText(e.target.value)} aria-label="Extra amount" />
        <div className="input-prefix">
          <span aria-hidden="true">₹</span>
          <input className="input num" inputMode="decimal" placeholder="0" value={text} onChange={(e) => setText(e.target.value)} aria-label="Extra amount in rupees" />
        </div>
      </div>
      <p className="loan-extra__says" role="status">
        {!extra ? (
          'Slide to see what it saves you.'
        ) : (
          <>
            {more.length <= loan.paid ? (
              'That clears it today. '
            ) : (
              <>
                Free in {monthOf(loan, more.length - 1)},{' '}
                {sooner ? (
                  <em>
                    {sooner} {sooner === 1 ? 'month' : 'months'} sooner
                  </em>
                ) : (
                  'the same month, with a smaller last EMI'
                )}
                .{' '}
              </>
            )}
            {saves > 0 ? (
              <>
                You save <em className="num">{rupees(saves)}</em> in interest.
              </>
            ) : (
              'There’s no interest to save on this one.'
            )}
          </>
        )}
      </p>
      <p className="field__hint">Nothing changes here: it’s only a what-if. Some banks charge a fee for paying early, so check yours first.</p>
    </div>
  );
}

function Loan({ loan }) {
  const toggle = useToggleBillPaid();
  const { remove } = useLoanMutations();
  const [open, setOpen] = useState(null); // 'months' or 'extra'
  const [confirming, setConfirming] = useState(false);
  const actions = useRef(null);
  const { bill, paid, months } = loan;
  const rows = schedule(loan);
  const free = finished(loan);
  const left = leftOf(loan, rows);
  const mine = Math.floor((1 - left / loan.amountPaise) * 100);
  const late = !free && daysUntil(bill.dueDate) < 0;
  // Paid this month: offer Undo, not the next month. If you're behind, the next one can be paid right away.
  const canPay = !free && (!bill.paidRecently || daysUntil(bill.dueDate) <= 0);

  // The button you pressed is replaced by another one: keep the keyboard there.
  const pressed = useRef(false);
  useEffect(() => {
    if (!pressed.current) return;
    pressed.current = false;
    if (document.activeElement === document.body) actions.current?.querySelector('button')?.focus();
  }, [paid]);
  const pay = (next) => {
    pressed.current = true;
    toggle.mutate({ id: bill.id, paid: next });
  };

  return (
    <div className="loan">
      <div className="loan__picture">
        <LoanArt kind={loan.kind} share={1 - left / loan.amountPaise} label={`${mine}% of ${what(loan)} is paid off`} />
        <p className="loan__caption">
          {free ? (
            `Every bit of ${what(loan)} is yours.`
          ) : (
            <>
              <b>{mine}%</b> of {what(loan)} is yours. The dashed part still belongs to the loan.
            </>
          )}
        </p>
      </div>
      <div className="loan__info">
        <p className="loan__name">
          <span>{loan.name}</span>{' '}
          <span className="num">
            {paid} of {months} EMIs paid
          </span>
        </p>
        <p className="loan__left">
          {free ? (
            <>
              All <em>yours.</em>
            </>
          ) : (
            <>
              <span className="num">{rupees(left)}</span> <em>left</em>
            </>
          )}
        </p>
        <dl className="loan__facts">
          <div>
            <dt>{free ? 'Finished' : 'Free in'}</dt>
            <dd>{monthOf(loan, months - 1)}</dd>
          </div>
          <div>
            <dt>Interest so far</dt>
            <dd className="num">{rupees(interestOf(rows.slice(0, paid)))}</dd>
          </div>
          <div>
            <dt>Interest to come</dt>
            <dd className="num">{rupees(interestOf(rows, paid))}</dd>
          </div>
        </dl>
        <div className="loan__due" ref={actions}>
          <p>
            {free ? (
              'No more EMIs. You’re done with this one.'
            ) : (
              <>
                <b className="num">{formatINR(bill.amountPaise)}</b>
                <span className={late ? 'is-late' : ''}>
                  {bill.paidRecently && !canPay ? `Paid ${formatDay(bill.lastPaidAt)} · next ${formatDay(bill.dueDate)}` : `${dueLabel(bill.dueDate)} · ${formatDay(bill.dueDate)}`}
                </span>
              </>
            )}
          </p>
          {canPay && (
            <Button size="sm" onClick={() => pay(true)} disabled={toggle.isPending} aria-label={`Mark the ${loan.name} EMI due ${formatDay(bill.dueDate)} paid`}>
              Mark EMI paid
            </Button>
          )}
          {bill.paidRecently && (
            <Button size="sm" variant="secondary" onClick={() => pay(false)} disabled={toggle.isPending} aria-label={`Undo the last ${loan.name} EMI`}>
              Undo
            </Button>
          )}
        </div>
        {(toggle.isError || remove.isError) && (
          <p className="field__error" role="alert">
            {errorMessage(toggle.error ?? remove.error, 'Could not update that loan.')}
          </p>
        )}
        <p className="loan__more">
          <button type="button" className="link-btn" onClick={() => setOpen('months')}>
            See every month
          </button>
          {!free && (
            <button type="button" className="link-btn" onClick={() => setOpen('extra')}>
              What if I pay extra?
            </button>
          )}
          <button
            type="button"
            className="link-btn"
            disabled={remove.isPending}
            onClick={() => (confirming ? remove.mutate(loan.id) : setConfirming(true))}
            onBlur={() => setConfirming(false)}
            title="EMIs you already paid stay in your expenses"
          >
            {confirming ? 'Really remove it?' : 'Remove'}
          </button>
        </p>
      </div>
      <Modal open={open === 'months'} onClose={() => setOpen(null)} title={`${loan.name}, every month`}>
        <EveryMonth loan={loan} rows={rows} />
      </Modal>
      <Modal open={open === 'extra'} onClose={() => setOpen(null)} title="What if I pay extra?">
        <PayExtra loan={loan} rows={rows} />
      </Modal>
    </div>
  );
}

export default function LoansCard() {
  const loans = useLoans();
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState(null);
  const list = loans.data ?? [];
  const loan = list.find((l) => l.id === picked) ?? list.find((l) => !finished(l)) ?? list[0];
  return (
    <Card
      className="loans"
      label="Your loans"
      icon={HandCoins}
      title={
        <>
          Your <em>loans</em>
        </>
      }
      action={
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => setAdding(true)} aria-label="Add a loan">
          Add
        </Button>
      }
    >
      {loans.isPending ? (
        <Skeleton height={160} radius={12} />
      ) : loans.isError ? (
        <ErrorState compact error={loans.error} onRetry={loans.refetch} />
      ) : !loan ? (
        <EmptyState title="No loans yet">Add one from Due &amp; owed and this card shows up on your Overview.</EmptyState>
      ) : (
        <>
          {list.length > 1 && (
            <div className="loan-kinds" role="group" aria-label="Which loan">
              {list.map((l) => (
                <button key={l.id} type="button" className="chip-btn" aria-pressed={l.id === loan.id} onClick={() => setPicked(l.id)}>
                  {l.name}
                </button>
              ))}
            </div>
          )}
          <Loan key={loan.id} loan={loan} />
        </>
      )}
      <Modal open={adding} onClose={() => setAdding(false)} title="Add a loan">
        <LoanForm onDone={() => setAdding(false)} />
      </Modal>
    </Card>
  );
}
