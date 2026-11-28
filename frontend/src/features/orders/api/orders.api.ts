import { apiRequest } from '@/lib/api-client';
import { Order, OrderStatus } from '../types/orders.types';

export const ordersApi = {
  listOrders: (status?: OrderStatus) =>
    apiRequest<Order[]>(`/api/orders${status ? `?status=${status}` : ''}`, {
      auth: true,
    }),

  confirmOrder: (id: number) =>
    apiRequest<Order>(`/api/orders/${id}/confirm`, {
      method: 'PATCH',
      auth: true,
    }),

  cancelOrder: (id: number) =>
    apiRequest<Order>(`/api/orders/${id}/cancel`, {
      method: 'PATCH',
      auth: true,
    }),
};
