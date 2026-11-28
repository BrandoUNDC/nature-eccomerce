import { apiRequest } from '@/lib/api-client';
import { PublicStoreSettings, StoreSettings } from '../types/settings.types';

export const settingsApi = {
  getPublicSettings: () => apiRequest<PublicStoreSettings>('/api/settings/public'),
  getAdminSettings: () => apiRequest<StoreSettings>('/api/settings', { auth: true }),
  updateSettings: (payload: Omit<StoreSettings, 'updatedAt'>) =>
    apiRequest<StoreSettings>('/api/settings', {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),
};
