import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dashboardApi, keys } from '../../../api';
import { useCurrentUser } from '../../../app/useAuth';
import { DEFAULT_LAYOUT, repair } from './layout';

// The shared demo account keeps its layout in this tab only, so visitors can't change it for each other.
const DEMO_KEY = 'kym.overviewLayout';

function readDemo() {
  try {
    return repair(JSON.parse(sessionStorage.getItem(DEMO_KEY)));
  } catch {
    return repair(null);
  }
}

// The signed-in account's Overview layout (spec §5.5). Always returns a usable layout:
// the default while loading, and anything stored is passed through repair().
export function useLayout() {
  const { data: user } = useCurrentUser();
  const isDemo = Boolean(user?.isDemo);
  const queryClient = useQueryClient();
  // Keyed by account, so a second sign-in in the same tab never sees (or saves over) the first one's layout.
  const queryKey = [...keys.dashboard, 'layout', user?.id ?? 'none'];

  const query = useQuery({
    queryKey,
    enabled: Boolean(user),
    staleTime: Infinity,
    queryFn: async () => (isDemo ? readDemo() : repair((await dashboardApi.layout()).data)),
  });

  const save = useMutation({
    mutationFn: async (layout) => {
      if (isDemo) {
        sessionStorage.setItem(DEMO_KEY, JSON.stringify(layout));
        return layout;
      }
      return repair((await dashboardApi.saveLayout(layout)).data);
    },
    networkMode: 'always', // offline: fail with an error instead of waiting forever
    onSuccess: (layout) => queryClient.setQueryData(queryKey, layout),
  });

  const reset = useMutation({
    mutationFn: async () => {
      if (isDemo) sessionStorage.removeItem(DEMO_KEY);
      else await dashboardApi.resetLayout();
      return repair(null);
    },
    networkMode: 'always',
    onSuccess: (layout) => queryClient.setQueryData(queryKey, layout),
  });

  return {
    layout: query.data ?? DEFAULT_LAYOUT,
    isPending: query.isPending,
    // The saved layout couldn't be loaded: editing would save the default over it, so it's blocked.
    loadError: query.isError ? query.error : null,
    retryLoad: query.refetch,
    save: save.mutateAsync,
    reset: reset.mutateAsync,
    saving: save.isPending || reset.isPending,
    error: save.error || reset.error,
    clearError: () => {
      save.reset();
      reset.reset();
    },
    isDemo,
  };
}
