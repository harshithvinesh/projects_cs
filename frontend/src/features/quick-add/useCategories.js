import { useQuery } from '@tanstack/react-query';
import { categoriesApi, keys } from '../../api';

export function useCategories() {
  return useQuery({
    queryKey: keys.categories,
    queryFn: async () => (await categoriesApi.list()).data,
    staleTime: 5 * 60 * 1000,
  });
}
