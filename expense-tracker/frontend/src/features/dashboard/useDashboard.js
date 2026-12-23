import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { consultationsApi, dashboardApi, keys, transactionsApi } from '../../api';
import { celebrate } from '../../lib/celebrate';
import { biggestThisWeek } from '../../lib/highlight';

// Each card loads (and fails) on its own, so one slow query never blanks the page.
export const useSummary = (params = {}) =>
  useQuery({
    queryKey: [...keys.dashboard, 'summary', params.from ?? 'month'],
    queryFn: async () => (await dashboardApi.summary(params)).data,
    placeholderData: (previous) => previous, // keep the old numbers on screen while a new period loads
  });

// Autumn's Analytics page: one whole financial year (undefined = the current FY).
export const useYear = (fy) =>
  useQuery({
    queryKey: [...keys.dashboard, 'year', fy ?? 'current'],
    queryFn: async () => (await dashboardApi.year(fy)).data,
    placeholderData: (previous) => previous,
  });

export const useTrend = (months = 12) =>
  useQuery({ queryKey: [...keys.dashboard, 'trend', months], queryFn: async () => (await dashboardApi.trend(months)).data });

// Spending per category for a period ({} = this month), largest first.
export const useTopCategories = (params = {}, limit = 5) =>
  useQuery({
    queryKey: [...keys.dashboard, 'categories', params.from ?? 'month', limit],
    queryFn: async () => (await dashboardApi.categories({ ...params, limit })).data,
    placeholderData: (previous) => previous,
  });

// Work vs personal for a period (F16).
export const useWork = (params = {}) =>
  useQuery({
    queryKey: [...keys.dashboard, 'work', params.from ?? 'month'],
    queryFn: async () => (await dashboardApi.work(params)).data,
  });

// TDS clients deducted in a range (PRD F13); the widget asks for the current FY.
export const useTds = (params) =>
  useQuery({
    queryKey: [...keys.dashboard, 'tds', params.from, params.to],
    queryFn: async () => (await dashboardApi.tds(params)).data,
  });

export const useLatestPurchase = () =>
  useQuery({ queryKey: [...keys.dashboard, 'latest'], queryFn: async () => (await dashboardApi.latestPurchase()).data });

export const useRecentPurchases = (limit = 8) =>
  useQuery({
    queryKey: [...keys.dashboard, 'recent', limit],
    queryFn: async () => (await dashboardApi.recentPurchases(limit)).data,
  });

// F22: expenses from the last 90 days, for the "When you spend" heatmap. Up to 500 rows (5 pages);
// the heatmap only needs date, amount and category.
const SPEND_DAYS = 90;
const MAX_PAGES = 5;
export const useSpendTimes = () =>
  useQuery({
    queryKey: [...keys.transactions, 'spend-times', SPEND_DAYS],
    queryFn: async () => {
      const from = new Date(Date.now() - SPEND_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const rows = [];
      let cursor;
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const body = await transactionsApi.list({ type: 'EXPENSE', from, limit: 100, ...(cursor && { cursor }) });
        rows.push(
          ...body.data.map((t) => ({ id: t.id, date: t.date, amountPaise: t.amountPaise, categoryId: t.categoryId, isRefund: t.isRefund })),
        );
        cursor = body.meta?.nextCursor;
        if (!cursor) break;
      }
      return rows;
    },
    staleTime: 5 * 60 * 1000,
  });

// F18 (owed part): sessions not paid yet, oldest first.
export const useOwed = () =>
  useQuery({
    queryKey: [...keys.consultations, 'unpaid'],
    queryFn: async () => {
      const rows = (await consultationsApi.list({ status: 'UNPAID', limit: 50 })).data;
      return rows.sort((a, b) => new Date(a.date) - new Date(b.date));
    },
  });

// Marking a session paid creates its income (backend), so every money view refreshes.
export function useSetConsultationStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => consultationsApi.update(id, { status }),
    onSuccess: (_data, { status }) => {
      if (status === 'PAID') celebrate();
      for (const key of [keys.consultations, keys.invoices, keys.dashboard, keys.transactions, keys.clients]) {
        queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
}

// The biggest expense since Monday (India time), for the highlighter in Transactions and Recent
// purchases. Uses the same 90 days of expenses as the heatmap, so it's the real biggest, not just the
// biggest on screen. Returns its id, or null.
export function useBiggestThisWeek() {
  const spend = useSpendTimes();
  return spend.data ? biggestThisWeek(spend.data) : null;
}
