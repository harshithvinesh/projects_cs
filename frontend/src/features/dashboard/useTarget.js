import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dashboardApi, keys, targetsApi } from "../../api";
import { useCurrentUser } from "../../app/useAuth";
import { thisMonthKey } from "./useBudget";

// Income target (spec: docs/superpowers/specs/2026-12-10-income-target-design.md).
const DEMO_KEY = "kym.demoTarget"; // the shared demo keeps its target in this tab only

function readDemo() {
  try {
    return JSON.parse(sessionStorage.getItem(DEMO_KEY)) || {};
  } catch {
    return {};
  }
}

// Same carry-forward rule as the backend, for the demo's tab-only targets.
function demoTarget(month = thisMonthKey()) {
  const rows = readDemo();
  if (rows[month]) return { month, ...rows[month], source: "set" };
  const from = Object.keys(rows).sort().reverse().find((k) => k < month && !rows[k].oneOff);
  return from
    ? { month, keepPaise: rows[from].keepPaise, oneOff: false, source: "carried" }
    : { month, keepPaise: null, oneOff: false, source: "none" };
}

// A value that settles `ms` after its last change (the slider's preview).
function useSettled(value, ms = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/**
 * The Target card's numbers for this month (always this month). `previewKeepPaise` (the editor's draft)
 * replaces the saved target while editing; the demo sends its tab-only target the same way.
 */
export function useTargetOverview(previewKeepPaise = null) {
  const { data: user } = useCurrentUser();
  const preview = useSettled(previewKeepPaise);
  const demoKeep = user?.isDemo ? demoTarget().keepPaise : null;
  const keepPaise = preview ?? demoKeep ?? null;
  return useQuery({
    queryKey: [...keys.target, user?.id ?? "none", keepPaise ?? "saved"],
    enabled: Boolean(user),
    placeholderData: keepPreviousData,
    queryFn: async () => (await dashboardApi.target(keepPaise ? { keepPaise } : {})).data,
  });
}

/** This month's saved target and whether it's one-off (the header shows it; the editor starts from it). */
export function useTargetMonth() {
  const { data: user } = useCurrentUser();
  const month = thisMonthKey();
  return useQuery({
    queryKey: [...keys.targets, user?.id ?? "none", month],
    enabled: Boolean(user),
    queryFn: async () =>
      user?.isDemo ? demoTarget(month) : (await targetsApi.list({ from: month, to: month })).data[0],
  });
}

function useTargetMutation(run) {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars) => run(vars, Boolean(user?.isDemo)),
    networkMode: "always",
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.targets });
      queryClient.invalidateQueries({ queryKey: keys.target });
    },
  });
}

/** Save this month's target: oneOff false = every month from now, true = just this month. */
export const useSaveTarget = () =>
  useTargetMutation(async ({ month, keepPaise, oneOff }, isDemo) => {
    if (isDemo) {
      sessionStorage.setItem(DEMO_KEY, JSON.stringify({ ...readDemo(), [month]: { keepPaise, oneOff } }));
      return null;
    }
    return (await targetsApi.save(month, { keepPaise, oneOff })).data;
  });

/** Clear this month's own target (an earlier every-month target may then carry in again). */
export const useClearTarget = () =>
  useTargetMutation(async ({ month }, isDemo) => {
    if (isDemo) {
      const rows = readDemo();
      delete rows[month];
      sessionStorage.setItem(DEMO_KEY, JSON.stringify(rows));
      return null;
    }
    await targetsApi.clear(month);
    return null;
  });
