import { apiRequest } from '@/lib/api-client';
import { Category, Product } from '../types/catalog.types';

export const catalogApi = {
  listCategories: (includeAll = false) =>
    apiRequest<Category[]>(`/api/catalog/categories${includeAll ? '?includeAll=true' : ''}`, {
      auth: includeAll,
    }),

  createCategory: (payload: { name: string; description?: string | null; isActive?: boolean }) =>
    apiRequest<Category>('/api/catalog/categories', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload),
    }),

  updateCategory: (
    id: number,
    payload: { name?: string; description?: string | null; isActive?: boolean }
  ) =>
    apiRequest<Category>(`/api/catalog/categories/${id}`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(payload),
    }),

  deleteCategory: (id: number) =>
    apiRequest<void>(`/api/catalog/categories/${id}`, {
      method: 'DELETE',
      auth: true,
    }),

  listProducts: (params?: { categoryId?: number; search?: string; includeAll?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.categoryId) qs.set('categoryId', String(params.categoryId));
    if (params?.search?.trim()) qs.set('search', params.search.trim());
    if (params?.includeAll) qs.set('includeAll', 'true');
    const query = qs.toString();
    return apiRequest<Product[]>(`/api/catalog/products${query ? `?${query}` : ''}`, {
      auth: Boolean(params?.includeAll),
    });
  },

  createProduct: (formData: FormData) =>
    apiRequest<Product>('/api/catalog/products', {
      method: 'POST',
      auth: true,
      body: formData,
    }),

  updateProduct: (id: number, formData: FormData) =>
    apiRequest<Product>(`/api/catalog/products/${id}`, {
      method: 'PATCH',
      auth: true,
      body: formData,
    }),

  updateStock: (id: number, stock: number) =>
    apiRequest<Product>(`/api/catalog/products/${id}/stock`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify({ stock }),
    }),

  deleteProduct: (id: number) =>
    apiRequest<{ deleted: boolean; deactivated: boolean }>(`/api/catalog/products/${id}`, {
      method: 'DELETE',
      auth: true,
    }),
};
