import { useQuery } from '@tanstack/react-query';
import { dashboardApi, keys } from '../../api';

// Each card loads (and fails) on its own, so one slow query never blanks the page.
export const useSummary = () =>
  useQuery({ queryKey: [...keys.dashboard, 'summary'], queryFn: async () => (await dashboardApi.summary()).data });

export const useTrend = (months = 12) =>
  useQuery({ queryKey: [...keys.dashboard, 'trend', months], queryFn: async () => (await dashboardApi.trend(months)).data });

export const useLatestPurchase = () =>
  useQuery({ queryKey: [...keys.dashboard, 'latest'], queryFn: async () => (await dashboardApi.latestPurchase()).data });

export const useRecentPurchases = (limit = 8) =>
  useQuery({
    queryKey: [...keys.dashboard, 'recent', limit],
    queryFn: async () => (await dashboardApi.recentPurchases(limit)).data,
  });
