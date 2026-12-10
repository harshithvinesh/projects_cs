import { useEffect, useId, useState } from "react";
import { Pencil, Target } from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import { errorMessage } from "../../api/client";
import { formatINR, rupeesToPaise } from "../../lib/money";
import { thisMonthKey } from "./useBudget";
import { useClearTarget, useSaveTarget, useTargetMonth, useTargetOverview } from "./useTarget";
import "./budget.css";
import "./target.css";

// Income target card (spec: docs/superpowers/specs/2026-12-10-income-target-design.md): what the owner
// wants to keep after tax this month, turned into billing needed, pace and sessions to go.

const STEP_PAISE = 100000; // ₹1,000 slider steps
const FLOOR_MAX = 10000000; // the slider reaches at least ₹1,00,000
const PORTAL = "https://www.incometax.gov.in";
const monthName = (key) =>
  new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${key}-01T00:00:00Z`),
  );
const fyNow = () => {
  const [y, m] = thisMonthKey().split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
};
const Money = ({ paise }) => <span className="num">{formatINR(paise)}</span>;

/** Billed against billing needed, with a tick where today's pace should be. */
function TargetBar({ billedPaise, neededPaise, expectedPaise }) {
  const fill = Math.min(1, billedPaise / neededPaise);
  const tick = Math.min(1, expectedPaise / neededPaise);
  return (
    <div className="target-bar" aria-hidden="true">
      <div className="target-bar__track">
        <span className="target-bar__fill" style={{ width: `${(fill * 100).toFixed(2)}%` }} />
      </div>
      <span className="target-bar__tick" style={{ left: `${(tick * 100).toFixed(2)}%` }}>
        <span className="mono">today</span>
      </span>
    </div>
  );
}

function HowItWorks({ ratesFy, onClose }) {
  return (
    <div className="target-how" role="dialog" aria-label="How this is worked out" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="target-how__head">
        <p className="mono">How this is worked out</p>
        <button type="button" className="target-how__close" onClick={onClose} autoFocus>
          Close
        </button>
      </div>
      <p>
        An estimate under the new tax regime, not tax advice. Your income is taken as presumptive income (50% of
        receipts); tax follows that year&apos;s slabs, the tax rebate and 4% cess, spread over the whole financial
        year so early months don&apos;t look tax-free.
      </p>
      <p>
        TDS a client deducts is tax already paid, so it doesn&apos;t lower what you keep. Billed counts every
        session this month, paid or not; cancelled ones never count.
        {ratesFy !== fyNow() && <> Using FY {ratesFy} rates until this year&apos;s are added.</>}
      </p>
      <p>
        Check your actual tax on the{" "}
        <a href={PORTAL} target="_blank" rel="noreferrer">
          income-tax portal
        </a>
        .
      </p>
    </div>
  );
}

function Editor({ saved, billedPaise, onDraft, onDone }) {
  const save = useSaveTarget();
  const clear = useClearTarget();
  const id = useId();
  const month = thisMonthKey();
  const [start] = useState(() => saved?.keepPaise ?? 5000000);
  const [paise, setPaise] = useState(start);
  const [text, setText] = useState(String(start / 100));
  const [oneOff, setOneOff] = useState(saved?.source === "set" && saved.oneOff);
  const typed = rupeesToPaise(text);
  const valid = typed !== null && typed >= 100 && typed <= 1000000000;
  const max = Math.max(3 * start, 3 * billedPaise, FLOOR_MAX, paise);
  // The card previews the starting amount as soon as the editor opens.
  useEffect(() => onDraft(start), [onDraft, start]);
  const change = (next) => {
    setPaise(next);
    onDraft(next);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    try {
      await save.mutateAsync({ month, keepPaise: paise, oneOff });
      onDone();
    } catch {
      // shown below the form
    }
  };
  const remove = async () => {
    try {
      await clear.mutateAsync({ month });
      onDone();
    } catch {
      // shown below the form
    }
  };
  const failed = save.error || clear.error;

  return (
    <form className="budget-edit" onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onDone()}>
      <label className="visually-hidden" htmlFor={`${id}-range`}>
        What you want to keep this month
      </label>
      <input
        id={`${id}-range`}
        className="budget-edit__range"
        type="range"
        min={STEP_PAISE}
        max={max}
        step={STEP_PAISE}
        value={paise}
        onChange={(e) => {
          const v = Number(e.target.value);
          change(v);
          setText(String(v / 100));
        }}
      />
      <span className="budget-edit__amount">
        <span aria-hidden="true">₹</span>
        <input
          aria-label="What you want to keep this month, in rupees"
          className="budget-edit__input num"
          inputMode="decimal"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const v = rupeesToPaise(e.target.value);
            if (v && v >= 100 && v <= 1000000000) change(v);
          }}
        />
      </span>
      <div className="chips budget-edit__when" role="group" aria-label="Which months">
        <button type="button" className="chip-btn" aria-pressed={!oneOff} onClick={() => setOneOff(false)}>
          Every month from now
        </button>
        <button type="button" className="chip-btn" aria-pressed={oneOff} onClick={() => setOneOff(true)}>
          Just this month
        </button>
      </div>
      <div className="budget-edit__actions">
        {saved?.source === "set" && (
          <Button variant="ghost" size="sm" type="button" loading={clear.isPending} onClick={remove}>
            Clear
          </Button>
        )}
        <Button variant="ghost" size="sm" type="button" onClick={onDone}>
          Cancel
        </Button>
        <Button size="sm" type="submit" loading={save.isPending} disabled={!valid}>
          Save
        </Button>
      </div>
      {failed && (
        <p className="form-error" role="alert">
          Couldn’t save the target. {errorMessage(failed)}
        </p>
      )}
    </form>
  );
}

function Figure({ label, children, note }) {
  return (
    <div className="target-fig">
      <span className="mono target-fig__label">{label}</span>
      <span className="target-fig__value">{children}</span>
      {note && <span className="mono target-fig__note">{note}</span>}
    </div>
  );
}

function Meter({ d, onHow }) {
  const sessions =
    d.sessionsMore === 0 ? "Reached" : d.sessionsMore != null ? `${d.sessionsMore} more` : "—";
  return (
    <>
      <div className="target-card__head">
        <p className="target-card__billed">
          <span className="num">{formatINR(d.billedPaise)}</span>
          <span className="target-card__of">
            billed of <Money paise={d.neededPaise} /> needed
          </span>
        </p>
        <span className={`target-pace${d.pace.onPace ? " target-pace--on" : ""}`}>
          {d.pace.onPace ? "On pace" : "Behind pace"}
        </span>
      </div>
      <TargetBar billedPaise={d.billedPaise} neededPaise={d.neededPaise} expectedPaise={d.pace.expectedPaise} />
      <div className="target-card__figs">
        <Figure
          label="Sessions to go"
          note={d.sessionsMore ? <>at <Money paise={d.avgFeePaise} /> avg</> : null}
        >
          {sessions}
        </Figure>
        <Figure label="Received">
          <Money paise={d.receivedPaise} />
        </Figure>
        <Figure label="Still owed">
          <Money paise={d.owedPaise} />
        </Figure>
        <Figure
          label="Est. tax"
          note={
            <button type="button" className="target-fig__how" onClick={onHow}>
              {d.ratesFy !== fyNow() ? `FY ${d.ratesFy} rates · how?` : "How it’s worked out"}
            </button>
          }
        >
          ≈ <Money paise={d.estTaxPaise} />
        </Figure>
      </div>
    </>
  );
}

export default function TargetCard() {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [how, setHow] = useState(false);
  const month = useTargetMonth();
  const overview = useTargetOverview(editing ? draft : null);
  const d = overview.data;
  const saved = month.data;
  const loading = overview.isPending || month.isPending;
  const error = overview.error || month.error;
  const stopEditing = () => {
    setEditing(false);
    setDraft(null);
  };

  return (
    <Card
      className="budget-card target-card"
      label="Income target"
      title={
        <>
          Target · <em>{monthName(thisMonthKey())}</em>
        </>
      }
      icon={Target}
      action={
        !loading && !error && !editing && saved?.keepPaise != null ? (
          <button
            type="button"
            className="budget-card__amount"
            onClick={() => setEditing(true)}
            aria-label="Change what you want to keep this month"
          >
            <span className="mono target-card__keep-label">keep</span>
            <Money paise={saved.keepPaise} />
            <Pencil size={14} aria-hidden="true" />
          </button>
        ) : null
      }
    >
      {loading ? (
        <>
          <Skeleton width="100%" height={18} />
          <Skeleton width="70%" height={14} />
        </>
      ) : error ? (
        <ErrorState
          compact
          error={error}
          onRetry={() => {
            overview.refetch();
            month.refetch();
          }}
        />
      ) : (
        <div className="budget-card__body target-card__body">
          {saved?.source === "carried" && !editing && (
            <p className="mono budget-card__source">Carried from an earlier month</p>
          )}
          {saved?.source === "set" && saved.oneOff && !editing && (
            <p className="mono budget-card__source">This month only</p>
          )}
          {editing && (
            <Editor saved={saved} billedPaise={d.billedPaise} onDraft={setDraft} onDone={stopEditing} />
          )}
          {d.estimate === "ok" && <Meter d={d} onHow={() => setHow(true)} />}
          {d.estimate === "over_limit" && (
            <>
              <p className="target-card__billed">
                <span className="num">{formatINR(d.billedPaise)}</span>
                <span className="target-card__of">
                  billed this month · estimate not available at this income ·{" "}
                  <button type="button" className="target-fig__how" onClick={() => setHow(true)}>
                    how?
                  </button>
                </span>
              </p>
              <div className="target-card__figs">
                <Figure label="Received">
                  <Money paise={d.receivedPaise} />
                </Figure>
                <Figure label="Still owed">
                  <Money paise={d.owedPaise} />
                </Figure>
              </div>
            </>
          )}
          {d.estimate === "no_target" && !editing && (
            <EmptyState
              title="No target yet"
              action={
                <Button size="sm" onClick={() => setEditing(true)}>
                  Set a target
                </Button>
              }
            >
              Set what you want to keep this month. Billed so far: <Money paise={d.billedPaise} />.
            </EmptyState>
          )}
          {how && <HowItWorks ratesFy={d.ratesFy} onClose={() => setHow(false)} />}
        </div>
      )}
    </Card>
  );
}
