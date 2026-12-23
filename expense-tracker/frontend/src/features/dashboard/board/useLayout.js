import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dashboardApi, keys } from '../../../api';
import { useCurrentUser } from '../../../app/useAuth';
import { useRoles } from '../../../app/useRoles';
import { forClients } from '../../../lib/roles';
import { defaultLayout, removeWidget, repair } from './layout';

// The shared demo account keeps its layout in this tab only, so visitors can't change it for each other.
const DEMO_KEY = 'kym.overviewLayout';

// null = never arranged, so the Overview follows the account's roles (F31).
// The Work card (v7) joins an older layout only for accounts that see the freelancer features.
function stored(raw, roles) {
  if (!raw) return null;
  const layout = repair(raw);
  return raw.v < 7 && !forClients(roles) ? removeWidget(layout, 'work') : layout;
}

function readDemo(roles) {
  try {
    return stored(JSON.parse(sessionStorage.getItem(DEMO_KEY)), roles);
  } catch {
    return null;
  }
}

// The signed-in account's Overview layout (spec §5.5). Always returns a usable layout:
// the default while loading, and anything stored is passed through repair().
export function useLayout() {
  const { data: user } = useCurrentUser();
  const { roles } = useRoles();
  const isDemo = Boolean(user?.isDemo);
  const queryClient = useQueryClient();
  // Keyed by account, so a second sign-in in the same tab never sees (or saves over) the first one's layout.
  const queryKey = [...keys.dashboard, 'layout', user?.id ?? 'none'];

  const query = useQuery({
    queryKey,
    enabled: Boolean(user),
    staleTime: Infinity,
    queryFn: async () => (isDemo ? readDemo(roles) : stored((await dashboardApi.layout()).data, roles)),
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
      return null;
    },
    networkMode: 'always',
    onSuccess: (layout) => queryClient.setQueryData(queryKey, layout),
  });

  return {
    layout: query.data ?? defaultLayout(roles),
    startLayout: defaultLayout(roles),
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
