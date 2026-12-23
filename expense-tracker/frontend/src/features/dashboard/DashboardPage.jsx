import { useState } from "react";
import { useOutletContext } from "react-router";
import {
  BriefcaseBusiness,
  Check,
  LayoutGrid,
  RotateCcw,
  X,
} from "lucide-react";
import { useRoles } from "../../app/useRoles";
import { periodRange } from "../../lib/dates";
import OverviewTop from "./OverviewTop";
import AutumnSky from "../mood/AutumnSky";
import ClassicSky from "../mood/ClassicSky";
import NightOwlSky from "../mood/NightOwlSky";
import RainySky from "../mood/RainySky";
import SpringSky from "../mood/SpringSky";
import SummerSky from "../mood/SummerSky";
import WinterSky from "../mood/WinterSky";
import { useSummary } from "./useDashboard";
import MonthPageTurn from "./MonthPageTurn";
import Board from "./board/Board";
import { BudgetDraftProvider } from "./BudgetDraftContext";
import { useLayout } from "./board/useLayout";
import { compact, removeWidget, repair } from "./board/layout";
import { useLoans } from "./useDues";
import Button from "../../components/ui/Button";
import { errorMessage } from "../../api/client";
import { SeasonPlus, TintTide } from "../mood/TintMoments";
import "./dashboard.css";

const PERIODS = [
  ["month", "This month"],
  ["last", "Last month"],
  ["fy", "This FY"],
];

// Overview v2 (docs/design/style-directions.html, plate 02; PRD §7).
export default function DashboardPage() {
  const { openQuickAdd } = useOutletContext();
  const [period, setPeriod] = useState("month");
  const range = periodRange(period);
  const summary = useSummary(range.params);
  const saved = useLayout();
  const { clients } = useRoles();
  // A draft layout while editing; null when not editing. Leaving the page drops it (nothing half-saved).
  const [draft, setDraft] = useState(null);
  const [wantsReset, setWantsReset] = useState(false);
  const editing = draft !== null;
  // The Loans card (F32) keeps its place but shows only once there is a loan, or an error to retry.
  const loans = useLoans();
  const shown =
    loans.isError || loans.data?.length
      ? saved.layout
      : removeWidget(saved.layout, "loans");

  const startEditing = () => {
    saved.clearError();
    setWantsReset(false);
    setDraft(saved.layout);
  };
  const change = (next) => {
    setWantsReset(false);
    setDraft(next);
  };
  const resetDraft = () => {
    setDraft(repair(saved.startLayout));
    setWantsReset(true);
  };
  const done = async () => {
    try {
      if (wantsReset) await saved.reset();
      else await saved.save(compact(draft)); // saved exactly as a reload will show it
      setDraft(null);
    } catch {
      // The error shows next to the buttons; the draft stays so nothing is lost.
    }
  };

  return (
    <BudgetDraftProvider>
      <div className="overview">
        <div className="ov-head">
          <SummerSky />
          <RainySky />
          <SpringSky />
          <ClassicSky />
          <NightOwlSky />
          <AutumnSky />
          <WinterSky />
          <OverviewTop summary={summary} />
        </div>

        <div className="overview__filters">
          <div
            className="chips"
            role="group"
            aria-label="Period for the totals"
          >
            {PERIODS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className="chip-btn tint-tide"
                aria-pressed={period === value}
                onClick={() => setPeriod(value)}
              >
                <TintTide />
                {label}
              </button>
            ))}
          </div>
          <span className="overview__spacer" />
          {editing ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                icon={X}
                aria-label="Cancel"
                onClick={() => setDraft(null)}
                disabled={saved.saving}
              >
                Cancel
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={RotateCcw}
                aria-label="Reset to default"
                onClick={resetDraft}
                disabled={saved.saving}
              >
                Reset to default
              </Button>
              <Button
                size="sm"
                icon={Check}
                aria-label={saved.error ? "Try again" : "Done"}
                onClick={done}
                loading={saved.saving}
              >
                {saved.error ? "Try again" : "Done"}
              </Button>
            </>
          ) : (
            <>
              <MonthPageTurn />
              <Button
                variant="secondary"
                size="sm"
                icon={LayoutGrid}
                className="overview__edit-btn"
                aria-label="Edit layout"
                onClick={startEditing}
                disabled={saved.isPending || Boolean(saved.loadError)}
              >
                Edit layout
              </Button>
              {clients && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => openQuickAdd("CONSULTATION")}
                  aria-label="Log a session"
                >
                  <BriefcaseBusiness size={16} aria-hidden="true" />
                  <span>Log a session</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn--primary btn--sm tint-tide"
                onClick={() => openQuickAdd("EXPENSE")}
                aria-label="Add expense"
              >
                <TintTide />
                <SeasonPlus size={16} />
                <span>Add expense</span>
              </button>
            </>
          )}
        </div>

        {!editing && saved.loadError && (
          <p className="form-error" role="alert">
            Couldn’t load your saved layout, so editing is off for now.{" "}
            {errorMessage(saved.loadError)}{" "}
            <button
              type="button"
              className="link-btn"
              onClick={() => saved.retryLoad()}
            >
              Try again
            </button>
          </p>
        )}
        {editing && saved.error && (
          <p className="form-error" role="alert">
            Couldn’t save your layout. {errorMessage(saved.error)} Your changes
            are kept.
          </p>
        )}
        {editing && (
          <p className="overview__edit-note" role="note">
            {saved.isDemo
              ? "This is the shared demo, so your layout resets when you close the tab. "
              : ""}
            <span className="edit-note--wide">
              Drag a card to move it, pull its corner to resize, or use the
              arrow keys (Shift + arrows to resize).
            </span>
            <span className="edit-note--narrow">
              Press and hold a card, then drag it to reorder, or use the ↑ ↓
              buttons.
            </span>
          </p>
        )}
        <Board
          layout={draft ?? shown}
          editing={editing}
          onChange={change}
          ctx={{ summary, range, period, openQuickAdd }}
        />
      </div>
    </BudgetDraftProvider>
  );
}
