import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { budgetsApi, keys } from "../../api";
import { useCurrentUser } from "../../app/useAuth";
import { budgetRatio, committedPaise, stepFor } from "../../lib/budget";
import { istDayKey } from "../../lib/dates";
import { useBudgetDraft } from "./BudgetDraftContext";
import { useSummary } from "./useDashboard";
import { useBills } from "./useDues";
import { usePlannedBuys } from "./usePlannedBuys";

// Monthly budget (spec: docs/superpowers/specs/2026-12-05-budget-weather-design.md).
const HISTORY = 6;
const DEMO_KEY = "kym.demoBudget"; // the shared demo keeps its budget in this tab only

export const thisMonthKey = (now = new Date()) => istDayKey(now).slice(0, 7);

function lastMonths(n, now = new Date()) {
  const [y, m] = thisMonthKey(now).split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

// Same rule as the backend: a month's own row, else the latest earlier row that isn't one-off.
function resolveDemo(rows, months) {
  const sorted = Object.keys(rows).sort();
  return months.map((month) => {
    if (rows[month]) return { month, ...rows[month], source: "set" };
    const from = [...sorted]
      .reverse()
      .find((k) => k < month && !rows[k].oneOff);
    return from
      ? {
          month,
          amountPaise: rows[from].amountPaise,
          oneOff: false,
          source: "carried",
        }
      : { month, amountPaise: null, oneOff: false, source: "none" };
  });
}

function readDemo() {
  try {
    return JSON.parse(sessionStorage.getItem(DEMO_KEY)) || {};
  } catch {
    return {};
  }
}

/** The last 6 months' budgets (oldest first; the last one is this month). */
export function useBudgetMonths() {
  const { data: user } = useCurrentUser();
  const isDemo = Boolean(user?.isDemo);
  return useQuery({
    queryKey: [...keys.budgets, user?.id ?? "none"],
    enabled: Boolean(user),
    queryFn: async () =>
      isDemo
        ? resolveDemo(readDemo(), lastMonths(HISTORY))
        : (await budgetsApi.list()).data,
  });
}

/** Save this month's budget: oneOff false = every month from now, true = just this month. */
export function useSaveBudget() {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ month, amountPaise, oneOff }) => {
      if (user?.isDemo) {
        sessionStorage.setItem(
          DEMO_KEY,
          JSON.stringify({ ...readDemo(), [month]: { amountPaise, oneOff } }),
        );
        return null;
      }
      return (await budgetsApi.save(month, { amountPaise, oneOff })).data;
    },
    networkMode: "always",
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.budgets }),
  });
}

/**
 * Everything the Budget card and the Rainy sky need for this month, with the slider's draft (if any)
 * in place of the saved budget. Amounts are paise.
 */
export function useBudgetNumbers() {
  const { draftPaise } = useBudgetDraft();
  const months = useBudgetMonths();
  const summary = useSummary(); // always this month
  const bills = useBills();
  const planned = usePlannedBuys();
  const totals = planned.data?.totals;
  const setAsidePaise = totals?.setAsidePaise ?? 0;
  const coveredPaise = totals?.coveredPaise ?? 0; // earlier months' savings for something bought this month
  const current = months.data?.at(-1) ?? null;
  const savedPaise = current?.amountPaise ?? null;
  const budgetPaise = draftPaise ?? savedPaise;
  const spentPaise = summary.data?.spentPaise ?? 0;
  const earnedPaise = summary.data?.earnedPaise ?? 0;
  const committed = committedPaise({
    spentPaise,
    bills: bills.data,
    planned: totals,
    now: new Date(),
  });
  const ratio = budgetRatio({
    budgetPaise,
    committedPaise: committed,
    spentPaise,
    earnedPaise,
  });
  const fixedPaise = (bills.data || [])
    .filter((b) => b.repeat === "MONTHLY" && !b.stoppedAt)
    .reduce((s, b) => s + b.amountPaise, 0);
  return {
    budgetPaise,
    savedPaise,
    source: current?.source ?? "none",
    oneOff: current?.oneOff ?? false,
    month: current?.month ?? thisMonthKey(),
    history: months.data ?? [],
    spentPaise,
    earnedPaise,
    duePaise: committed - spentPaise - setAsidePaise + coveredPaise,
    setAsidePaise,
    coveredPaise,
    committedPaise: committed,
    fixedPaise,
    ratio,
    step: stepFor(ratio),
    loading: months.isPending || summary.isPending || bills.isPending || planned.isPending,
    error: months.error || summary.error || bills.error || planned.error,
    retry: () => {
      months.refetch();
      summary.refetch();
      bills.refetch();
      planned.refetch();
    },
  };
}
