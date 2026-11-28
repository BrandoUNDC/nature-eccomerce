import { apiRequest } from '@/lib/api-client';
import { DeliveryOption, WhatsAppCheckoutResponse } from '../types/cart.types';

export const checkoutApi = {
  createWhatsAppCheckout: (payload: {
    customerName?: string | null;
    deliveryType?: DeliveryOption | null;
    items: Array<{ productId: number; quantity: number }>;
  }) =>
    apiRequest<WhatsAppCheckoutResponse>('/api/orders/whatsapp-checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
