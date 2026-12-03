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
  const queryKey = [...keys.dashboard, 'layout', isDemo ? 'demo' : 'account'];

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
    onSuccess: (layout) => queryClient.setQueryData(queryKey, layout),
  });

  const reset = useMutation({
    mutationFn: async () => {
      if (isDemo) sessionStorage.removeItem(DEMO_KEY);
      else await dashboardApi.resetLayout();
      return repair(null);
    },
    onSuccess: (layout) => queryClient.setQueryData(queryKey, layout),
  });

  return {
    layout: query.data ?? DEFAULT_LAYOUT,
    isPending: query.isPending,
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
