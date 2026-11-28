export interface PublicStoreSettings {
  storeName: string;
  storeSubtitle: string;
  currencySymbol: string;
  pickupAddress: string | null;
  whatsappConfigured: boolean;
}

export interface StoreSettings {
  storeName: string;
  storeSubtitle: string;
  countryCode: string;
  whatsappNumber: string;
  currencySymbol: string;
  whatsappGreeting: string;
  pickupAddress: string | null;
  updatedAt?: string;
}
