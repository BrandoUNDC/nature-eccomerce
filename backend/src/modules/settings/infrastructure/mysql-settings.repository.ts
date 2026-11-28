import { RowDataPacket } from 'mysql2/promise';
import { getPool } from '../../../database/pool';
import { StoreSettings } from '../domain/entities/store-settings';
import { SettingsRepository } from '../domain/repositories/settings.repository';

interface SettingsRow extends RowDataPacket {
  id: number;
  store_name: string;
  store_subtitle: string;
  country_code: string;
  whatsapp_number: string;
  currency_symbol: string;
  whatsapp_greeting: string;
  pickup_address: string | null;
  updated_at: Date;
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Vereda Botica Natural',
  storeSubtitle: 'Extractos puros, despensa orgánica y herbolaria contemporánea.',
  countryCode: '51',
  whatsappNumber: '987654321',
  currencySymbol: 'S/',
  whatsappGreeting: 'Hola, deseo realizar el siguiente pedido en la tienda',
  pickupAddress: 'Miraflores, Lima (previa coordinación)',
};

export class MysqlSettingsRepository implements SettingsRepository {
  async getSettings(): Promise<StoreSettings> {
    const [rows] = await getPool().query<SettingsRow[]>(
      'SELECT * FROM store_settings WHERE id = 1 LIMIT 1'
    );
    const row = rows[0];
    if (!row) {
      await this.updateSettings(DEFAULT_SETTINGS);
      return DEFAULT_SETTINGS;
    }
    return {
      storeName: row.store_name,
      storeSubtitle: row.store_subtitle,
      countryCode: row.country_code,
      whatsappNumber: row.whatsapp_number,
      currencySymbol: row.currency_symbol,
      whatsappGreeting: row.whatsapp_greeting,
      pickupAddress: row.pickup_address,
      updatedAt: row.updated_at,
    };
  }

  async updateSettings(data: Omit<StoreSettings, 'updatedAt'>): Promise<StoreSettings> {
    await getPool().query(
      `INSERT INTO store_settings
        (id, store_name, store_subtitle, country_code, whatsapp_number, currency_symbol, whatsapp_greeting, pickup_address)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        store_name = VALUES(store_name),
        store_subtitle = VALUES(store_subtitle),
        country_code = VALUES(country_code),
        whatsapp_number = VALUES(whatsapp_number),
        currency_symbol = VALUES(currency_symbol),
        whatsapp_greeting = VALUES(whatsapp_greeting),
        pickup_address = VALUES(pickup_address)`,
      [
        data.storeName,
        data.storeSubtitle,
        data.countryCode,
        data.whatsappNumber,
        data.currencySymbol,
        data.whatsappGreeting,
        data.pickupAddress,
      ]
    );
    return this.getSettings();
  }
}
