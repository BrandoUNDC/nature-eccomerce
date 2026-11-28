import { useQuery } from '@tanstack/react-query';
import { catalogApi } from '../api/catalog.api';

export function useCategories(includeAll = false) {
  return useQuery({
    queryKey: ['categories', { includeAll }],
    queryFn: () => catalogApi.listCategories(includeAll),
  });
}

export function useProducts(params?: {
  categoryId?: number;
  search?: string;
  includeAll?: boolean;
}) {
  return useQuery({
    queryKey: ['products', params ?? {}],
    queryFn: () => catalogApi.listProducts(params),
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}
