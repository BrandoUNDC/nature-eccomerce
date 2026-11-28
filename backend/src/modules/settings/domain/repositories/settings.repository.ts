import { StoreSettings } from '../entities/store-settings';

export interface SettingsRepository {
  getSettings(): Promise<StoreSettings>;
  updateSettings(data: Omit<StoreSettings, 'updatedAt'>): Promise<StoreSettings>;
}
