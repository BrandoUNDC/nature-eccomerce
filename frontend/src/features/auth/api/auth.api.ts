import { apiRequest } from '@/lib/api-client';
import { AdminProfile, LoginResponse } from '../types/auth.types';

export const authApi = {
  login: (email: string, password: string) =>
    apiRequest<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  me: () => apiRequest<AdminProfile>('/api/auth/me', { auth: true }),

  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<{ updated: boolean }>('/api/auth/change-password', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};
