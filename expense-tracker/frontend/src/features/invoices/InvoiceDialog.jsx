import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { errorMessage } from '../../api/client';
import { useCurrentUser } from '../../app/useAuth';
import { useMood } from '../../app/useMood';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { daysAgo, formatDay } from '../../lib/dates';
import { invoiceFile, prepareInvoice } from '../../lib/invoicePage';
import { invoiceMessage } from '../../lib/invoicePdf';
import { formatINR } from '../../lib/money';
import UpiForm from './UpiForm';
import { useInvoiceAction } from './useInvoices';
import './invoices.css';

const MAX_SESSIONS = 20; // what fits on one page; the server checks it too
const DAY_MS = 86_400_000;
const count = (n) => `${n} session${n === 1 ? '' : 's'}`;

function Page({ invoice }) {
  const ref = useRef(null);
  const [big, setBig] = useState(false);
  useEffect(() => {
    let current = true; // a slower, older drawing must not land on top of a newer one
    prepareInvoice(invoice).then((draw) => current && ref.current && draw(ref.current));
    return () => {
      current = false;
    };
  }, [invoice]);

  return (
    <div className={`invoice__view ${big ? 'is-big' : ''}`}>
      <button type="button" onClick={() => setBig((b) => !b)} aria-label={big ? 'Make the invoice smaller' : 'Zoom in on the invoice'}>
        <canvas ref={ref} width={210} height={297} />
      </button>
    </div>
  );
}

function Draft({ client, sessions, onMade }) {
  const { data: user } = useCurrentUser();
  const { mood } = useMood();
  const create = useInvoiceAction('create');
  const [picked, setPicked] = useState(() => new Set(sessions.slice(0, MAX_SESSIONS).map((s) => s.id)));
  const [dueDays, setDueDays] = useState(7);
  const [now] = useState(() => Date.now());

  const invoice = useMemo(() => {
    const lines = sessions.filter((s) => picked.has(s.id));
    const sum = (key) => lines.reduce((t, s) => t + s[key], 0);
    return {
      number: 'Draft',
      issuedAt: now,
      dueAt: now + dueDays * DAY_MS,
      fromName: user.name || user.username,
      clientName: client.name,
      upiId: user.upiId,
      mood,
      lines,
      feePaise: sum('feePaise'),
      tdsPaise: sum('tdsPaise'),
      payPaise: sum('feePaise') - sum('tdsPaise'),
    };
  }, [client, sessions, picked, dueDays, now, user, mood]);

  function toggle(id) {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
  }

  function make() {
    create.mutate({ clientId: client.id, sessionIds: [...picked], dueDays, mood }, { onSuccess: (body) => onMade(body.data) });
  }

  return (
    <div className="invoice">
      <div className="invoice__panel">
        <p className="field__hint">Unpaid sessions are already ticked.</p>
        <ul className="invoice__pick">
          {sessions.map((s) => {
            const late = daysAgo(s.date);
            const on = picked.has(s.id);
            return (
              <li key={s.id}>
                <label>
                  <input type="checkbox" checked={on} disabled={!on && picked.size >= MAX_SESSIONS} onChange={() => toggle(s.id)} />
                  <span>
                    {formatDay(s.date)}
                    <small className={late > 7 ? 'is-late' : undefined}>{late > 0 ? `Unpaid for ${late} day${late === 1 ? '' : 's'}` : 'Unpaid'}</small>
                  </span>
                  <span className="num">{formatINR(s.feePaise)}</span>
                </label>
              </li>
            );
          })}
        </ul>
        {sessions.length > MAX_SESSIONS && <p className="field__hint">Up to {MAX_SESSIONS} sessions fit on one invoice.</p>}
        {invoice.tdsPaise > 0 && (
          <div className="invoice__row">
            <span>TDS they deduct</span>
            <span className="num">−{formatINR(invoice.tdsPaise)}</span>
          </div>
        )}
        <label className="invoice__row">
          <span>Pay within</span>
          <select className="input" value={dueDays} onChange={(e) => setDueDays(Number(e.target.value))}>
            {[7, 15, 30].map((d) => (
              <option key={d} value={d}>
                {d} days
              </option>
            ))}
          </select>
        </label>
        <div className="invoice__row">
          <span>To pay</span>
          <span className="invoice__sum num">{formatINR(invoice.payPaise)}</span>
        </div>
        {!user.upiId && <UpiForm user={user} />}
        {create.isError && (
          <p className="form-error" role="alert">
            {errorMessage(create.error)}
          </p>
        )}
        <div className="invoice__actions">
          <Button onClick={make} loading={create.isPending} disabled={!user.upiId || invoice.payPaise <= 0}>
            Make invoice
          </Button>
        </div>
        <p className="field__hint">Once it’s made it can’t be edited. If something’s wrong, cancel it and make a new one.</p>
      </div>
      <Page invoice={invoice} />
    </div>
  );
}

const canShareFiles = () => {
  try {
    return Boolean(navigator.canShare?.({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] }));
  } catch {
    return false;
  }
};

function save(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // some browsers read it a moment later
}

function Made({ invoice, onChange }) {
  const markPaid = useInvoiceAction('markPaid');
  const undoPaid = useInvoiceAction('undoPaid');
  const cancel = useInvoiceAction('cancel');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const busy = markPaid.isPending || undoPaid.isPending || cancel.isPending;
  const message = invoiceMessage(invoice);
  const sent = invoice.status === 'SENT';

  function run(action) {
    setError('');
    setConfirming(false);
    action.mutate(invoice.id, { onSuccess: (body) => onChange(body.data), onError: (err) => setError(errorMessage(err)) });
  }

  async function withFile(send) {
    setError('');
    try {
      await send(await invoiceFile(invoice));
    } catch (err) {
      if (err.name !== 'AbortError') setError('Couldn’t share the PDF. Try saving it instead.'); // AbortError: they closed the share sheet
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this message:', message); // clipboard blocked: let them copy by hand
    }
  }

  return (
    <div className="invoice">
      <div className="invoice__panel">
        {sent && (
          <>
            <p className="field__hint">Send the PDF with this message. Your client can scan it and pay {formatINR(invoice.payPaise)}.</p>
            <div className="invoice__message">
              <p>{message}</p>
              <button type="button" className="mini-btn" onClick={copy}>
                {copied ? 'COPIED ✓' : 'COPY'}
              </button>
            </div>
          </>
        )}
        {invoice.status === 'PAID' && (
          <p>
            {count(invoice.lines.length)} marked paid. {formatINR(invoice.payPaise)} added to your income
            {invoice.tdsPaise > 0 && `, ${formatINR(invoice.tdsPaise)} to TDS`}.
          </p>
        )}
        {invoice.status === 'CANCELLED' && <p>This invoice was cancelled. Its sessions can go on a new one, and its number stays used.</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {confirming ? (
          <div className="invoice__actions" role="group" aria-label="Cancel this invoice?">
            <p>Cancel {invoice.number}? This can’t be undone. If you already sent it, tell your client not to pay it.</p>
            <Button variant="danger" onClick={() => run(cancel)}>
              Yes, cancel it
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        ) : (
          <div className="invoice__actions">
            {canShareFiles() && (
              <Button icon={Share2} variant={sent ? 'primary' : 'secondary'} onClick={() => withFile((file) => navigator.share({ files: [file], text: message }))}>
                Share the PDF
              </Button>
            )}
            <Button icon={Download} variant="secondary" onClick={() => withFile(save)}>
              Save the PDF
            </Button>
            {sent && (
              <Button variant="secondary" disabled={busy} onClick={() => run(markPaid)}>
                Mark paid
              </Button>
            )}
            {sent && (
              <Button variant="ghost" disabled={busy} onClick={() => setConfirming(true)}>
                Cancel invoice
              </Button>
            )}
            {invoice.status === 'PAID' && (
              <Button variant="ghost" disabled={busy} onClick={() => run(undoPaid)}>
                Not paid after all
              </Button>
            )}
          </div>
        )}
      </div>
      <Page invoice={invoice} />
    </div>
  );
}

/** invoice: an existing one to open, or null to make one from the client's unpaid sessions. Mount it only while open. */
export default function InvoiceDialog({ client, sessions, invoice, onClose }) {
  const [current, setCurrent] = useState(invoice);
  // The sessions leave the unpaid list as soon as the invoice is made, so keep what was there on opening.
  const [billable] = useState(sessions);
  return (
    <Modal open onClose={onClose} title={current ? `Invoice ${current.number}` : `Invoice for ${client.name}`}>
      {current ? <Made invoice={current} onChange={setCurrent} /> : <Draft client={client} sessions={billable} onMade={setCurrent} />}
    </Modal>
  );
}
