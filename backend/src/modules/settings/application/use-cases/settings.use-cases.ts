import { AppError } from '../../../../shared/kernel/app-error';
import {
  normalizeDigits,
  PublicStoreSettings,
  StoreSettings,
} from '../../domain/entities/store-settings';
import { SettingsRepository } from '../../domain/repositories/settings.repository';

export class GetPublicSettingsUseCase {
  constructor(private readonly repo: SettingsRepository) {}

  async execute(): Promise<PublicStoreSettings> {
    const s = await this.repo.getSettings();
    return {
      storeName: s.storeName,
      storeSubtitle: s.storeSubtitle,
      currencySymbol: s.currencySymbol,
      pickupAddress: s.pickupAddress,
      whatsappConfigured: s.whatsappNumber.length >= 6 && s.countryCode.length >= 1,
    };
  }
}

export class UpdateSettingsUseCase {
  constructor(private readonly repo: SettingsRepository) {}

  async execute(input: Omit<StoreSettings, 'updatedAt'>): Promise<StoreSettings> {
    const countryCode = normalizeDigits(input.countryCode);
    let whatsappNumber = normalizeDigits(input.whatsappNumber);

    // If the user pasted the country code inside whatsappNumber (e.g. 51987654321 with countryCode 51), strip duplicate prefix cleanly
    if (
      countryCode &&
      whatsappNumber.length > 9 &&
      whatsappNumber.startsWith(countryCode)
    ) {
      whatsappNumber = whatsappNumber.slice(countryCode.length);
    }

    if (countryCode.length < 1 || countryCode.length > 4) {
      throw new AppError('El código de país debe contener entre 1 y 4 dígitos (ej. 51).', 400);
    }

    if (whatsappNumber.length < 6 || whatsappNumber.length > 14) {
      throw new AppError('El número de WhatsApp debe contener entre 6 y 14 dígitos.', 400);
    }

    return this.repo.updateSettings({
      storeName: input.storeName.trim(),
      storeSubtitle: input.storeSubtitle.trim(),
      countryCode,
      whatsappNumber,
      currencySymbol: input.currencySymbol.trim() || 'S/',
      whatsappGreeting: input.whatsappGreeting.trim(),
      pickupAddress: input.pickupAddress?.trim() || null,
    });
  }
}
