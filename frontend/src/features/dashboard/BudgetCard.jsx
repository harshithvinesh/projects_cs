import { useEffect, useId, useState } from "react";
import { Pencil, Wallet } from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import { errorMessage } from "../../api/client";
import { useMood } from "../../app/useMood";
import { formatINR, formatINRCompact, rupeesToPaise } from "../../lib/money";
import { shortMonth } from "../../lib/dates";
import { useTabHidden } from "../mood/useSkyArea";
import { useBudgetDraft } from "./BudgetDraftContext";
import { useBudgetNumbers, useSaveBudget } from "./useBudget";
import { useTopCategories, useTrend } from "./useDashboard";
import { BudgetLife } from "../mood/TintMoments";
import "./budget.css";

// Monthly budget card (spec: docs/superpowers/specs/2026-12-05-budget-weather-design.md): this month
// against the budget, as a bar that fills like water. Editing drags a draft the Rainy sky follows live.

const STEP_PAISE = 100000; // ₹1,000 slider steps
const FALLBACK_MAX = 10000000; // ₹1,00,000 when there's no budget and no earnings yet
const pct = (n) => `${Math.round(n * 100)}%`;
const monthName = (key) =>
  new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${key}-01T00:00:00Z`));

/** The liquid bar: spent (with a moving water surface), bills still due (striped), anything over in red. */
function BudgetBar({ budgetPaise, spentPaise, committedPaise }) {
  // The first value seen; a ripple runs only when the number changes after that.
  const [first] = useState(committedPaise);
  const total = Math.max(budgetPaise, committedPaise, 1);
  const cut = (paise) =>
    `inset(0 ${(100 - (Math.min(paise, total) / total) * 100).toFixed(2)}% 0 0)`;
  const budgetAt = (budgetPaise / total) * 100;
  const over = committedPaise > budgetPaise;
  return (
    <div className="budget-bar" aria-hidden="true">
      <div
        className="budget-bar__layer budget-bar__over"
        style={{ clipPath: cut(committedPaise) }}
      />
      <div
        className="budget-bar__layer budget-bar__due"
        style={{ clipPath: cut(Math.min(committedPaise, budgetPaise)) }}
      />
      <div
        className="budget-bar__layer budget-bar__spent"
        style={{ clipPath: cut(Math.min(spentPaise, budgetPaise)) }}
      >
        <svg
          className="budget-bar__wave"
          viewBox="0 0 200 10"
          preserveAspectRatio="none"
        >
          <path d="M0,5 Q12.5,0 25,5 T50,5 T75,5 T100,5 T125,5 T150,5 T175,5 T200,5 V10 H0 Z" />
        </svg>
        <BudgetLife />
      </div>
      {over && (
        <span className="budget-bar__mark" style={{ left: `${budgetAt}%` }} />
      )}
      {committedPaise !== first && (
        <span key={committedPaise} className="budget-bar__ripple" />
      )}
    </div>
  );
}

function Editor({ n, onDone }) {
  const { setDraftPaise } = useBudgetDraft();
  const save = useSaveBudget();
  const id = useId();
  // Fixed when the editor opens, so a refetch while dragging can't reset the draft under the slider.
  const [start] = useState(
    () =>
      n.savedPaise ??
      Math.max(
        STEP_PAISE,
        Math.round(n.committedPaise / STEP_PAISE) * STEP_PAISE,
      ),
  );
  const [paise, setPaise] = useState(start);
  const [text, setText] = useState(String(start / 100));
  const [oneOff, setOneOff] = useState(n.source === "set" && n.oneOff);
  const typed = rupeesToPaise(text);
  const valid = typed !== null && typed >= 100 && typed <= 1000000000;
  const max = Math.max(
    2 * Math.max(n.savedPaise ?? 0, n.earnedPaise),
    FALLBACK_MAX,
    paise,
  );

  // The sky follows the draft from the start; leaving the editor any way drops it.
  useEffect(() => {
    setDraftPaise(start);
    return () => setDraftPaise(null);
  }, [setDraftPaise, start]);

  const change = (next) => {
    setPaise(next);
    setDraftPaise(next);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    try {
      await save.mutateAsync({ month: n.month, amountPaise: paise, oneOff });
      onDone();
    } catch {
      // shown below the form
    }
  };

  return (
    <form
      className="budget-edit"
      onSubmit={submit}
      onKeyDown={(e) => e.key === "Escape" && onDone()}
    >
      <label className="visually-hidden" htmlFor={`${id}-range`}>
        Monthly budget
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
          aria-label="Monthly budget in rupees"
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
      <div
        className="chips budget-edit__when"
        role="group"
        aria-label="Which months"
      >
        <button
          type="button"
          className="chip-btn"
          aria-pressed={!oneOff}
          onClick={() => setOneOff(false)}
        >
          Every month from now
        </button>
        <button
          type="button"
          className="chip-btn"
          aria-pressed={oneOff}
          onClick={() => setOneOff(true)}
        >
          Just this month
        </button>
      </div>
      <div className="budget-edit__actions">
        <Button variant="ghost" size="sm" type="button" onClick={onDone}>
          Cancel
        </Button>
        <Button
          size="sm"
          type="submit"
          loading={save.isPending}
          disabled={!valid}
        >
          Save
        </Button>
      </div>
      {save.error && (
        <p className="form-error" role="alert">
          Couldn’t save the budget. {errorMessage(save.error)}
        </p>
      )}
    </form>
  );
}

function Categories({ spentPaise }) {
  const top = useTopCategories({}, 4);
  if (!top.data?.length || !spentPaise) return null;
  const rows = top.data.map((c) => ({
    key: c.categoryId ?? "none",
    name: c.name,
    paise: c.spentPaise,
  }));
  const other = spentPaise - rows.reduce((s, r) => s + r.paise, 0);
  if (other > 0) rows.push({ key: "other", name: "Other", paise: other });
  return (
    <ul className="budget-cats" aria-label="Spent by category">
      {rows.map((r) => (
        <li key={r.key}>
          <span className="budget-cats__name">{r.name}</span>
          <span
            className="budget-cats__bar"
            style={{ "--share": r.paise / spentPaise }}
            aria-hidden="true"
          />
          <span className="num">{formatINRCompact(r.paise)}</span>
        </li>
      ))}
    </ul>
  );
}

function History({ history }) {
  const trend = useTrend(6);
  if (!trend.data) return null;
  const spent = new Map(trend.data.map((m) => [m.month, m.spentPaise]));
  const top = Math.max(
    1,
    ...history.map((h) =>
      Math.max(h.amountPaise ?? 0, spent.get(h.month) ?? 0),
    ),
  );
  return (
    <ol
      className="budget-history"
      aria-label="Spent against the budget, last 6 months"
    >
      {history.map((h) => {
        const s = spent.get(h.month) ?? 0;
        const label = `${shortMonth(h.month)}: spent ${formatINR(s)}${h.amountPaise ? ` of ${formatINR(h.amountPaise)}` : ", no budget"}`;
        return (
          <li key={h.month}>
            <span className="budget-history__col" aria-hidden="true">
              <span
                className={`budget-history__spent ${h.amountPaise && s > h.amountPaise ? "is-over" : ""}`}
                style={{ "--h": s / top }}
              />
              {h.amountPaise && (
                <span
                  className="budget-history__budget"
                  style={{ "--h": h.amountPaise / top }}
                />
              )}
            </span>
            <span className="mono">{shortMonth(h.month)}</span>
            <span className="visually-hidden num">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Over budget: a red pen strikes through what was left and writes the overspend in the margin,
 * like a teacher's correction. Drawn when it mounts; just there with effects off or reduced motion.
 */
function RedPen({ overPaise }) {
  return (
    <span className="red-pen">
      <span className="red-pen__struck">
        <span className="num">{formatINR(0)}</span> left
        <svg className="red-pen__strike" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
          <path pathLength="1" d="M2,17 C30,13 60,19 98,14" />
          <path pathLength="1" d="M6,22 C35,18 65,22 94,9" />
        </svg>
      </span>
      <span className="red-pen__note">
        over by <span className="num">{formatINR(overPaise)}</span>
        <svg className="red-pen__ring" viewBox="0 0 22 22" aria-hidden="true">
          <path d="M11 2 C3 2,1 10,3 15 C6 21,17 21,20 14 C22 8,17 1,10 3" />
          <path d="M11 7 V13 M11 16 V16.5" />
        </svg>
      </span>
    </span>
  );
}

export default function BudgetCard() {
  const n = useBudgetNumbers();
  const { effects } = useMood();
  const hidden = useTabHidden();
  const [editing, setEditing] = useState(false);
  const cls = [
    "budget-card",
    !effects && "budget-card--still",
    hidden && "budget-card--paused",
  ]
    .filter(Boolean)
    .join(" ");
  const has = n.budgetPaise !== null;
  const left = has ? n.budgetPaise - n.committedPaise : 0;

  return (
    <Card
      className={cls}
      label="Monthly budget"
      title={
        <>
          Budget · <em>{monthName(n.month)}</em>
        </>
      }
      icon={Wallet}
      action={
        !n.loading && !n.error && !editing && n.savedPaise !== null ? (
          <button
            type="button"
            className="budget-card__amount"
            onClick={() => setEditing(true)}
            aria-label="Change the monthly budget"
          >
            <span className="num">{formatINR(n.savedPaise)}</span>
            <Pencil size={14} aria-hidden="true" />
          </button>
        ) : null
      }
    >
      {n.loading ? (
        <>
          <Skeleton width="100%" height={18} />
          <Skeleton width="70%" height={14} />
        </>
      ) : n.error ? (
        <ErrorState compact error={n.error} onRetry={n.retry} />
      ) : (
        <div className="budget-card__body">
          {n.source !== "none" && n.savedPaise !== null && !editing && (
            <p className="mono budget-card__source">
              {n.source === "carried"
                ? "Carried from an earlier month"
                : n.oneOff
                  ? "This month only"
                  : "Every month"}
            </p>
          )}
          {editing && <Editor n={n} onDone={() => setEditing(false)} />}
          {has ? (
            <>
              <div className="budget-card__meter">
                <BudgetBar
                  budgetPaise={n.budgetPaise}
                  spentPaise={n.spentPaise}
                  committedPaise={n.committedPaise}
                />
                <p className="budget-card__left">
                  <strong>{pct(n.committedPaise / n.budgetPaise)}</strong>
                  {" · "}
                  {left >= 0 ? (
                    <>
                      <span className="num">{formatINR(left)}</span> left
                    </>
                  ) : (
                    <RedPen overPaise={-left} />
                  )}
                </p>
              </div>
              <p className="budget-card__figures">
                Spent <span className="num">{formatINR(n.spentPaise)}</span> ·
                Bills still due{" "}
                <span className="num">{formatINR(n.duePaise)}</span> ·
                {n.setAsidePaise > 0 && (
                  <>
                    {" "}Set aside{" "}
                    <span className="num">{formatINR(n.setAsidePaise)}</span> ·
                  </>
                )}
                {n.coveredPaise > 0 && (
                  <>
                    {" "}From savings{" "}
                    <span className="num">−{formatINR(n.coveredPaise)}</span> ·
                  </>
                )}{" "}
                Earned{" "}
                <span className="num">{formatINR(n.earnedPaise)}</span> · Fixed
                costs <span className="num">{formatINR(n.fixedPaise)}</span>
              </p>
              <Categories spentPaise={n.spentPaise} />
              <History history={n.history} />
            </>
          ) : (
            !editing && (
              <EmptyState
                title="No budget yet"
                action={
                  <Button size="sm" onClick={() => setEditing(true)}>
                    Set a monthly budget
                  </Button>
                }
              >
                Set a monthly budget to see how the month is going.
              </EmptyState>
            )
          )}
        </div>
      )}
    </Card>
  );
}
