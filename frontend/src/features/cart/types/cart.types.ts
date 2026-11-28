export type DeliveryOption = 'ENVIO' | 'RECOJO';

export interface CartItem {
  productId: number;
  name: string;
  slug: string;
  presentation: string;
  price: number;
  imageUrl: string | null;
  quantity: number;
  maxStock: number;
}

export interface WhatsAppCheckoutResponse {
  order: {
    id: number;
    orderCode: string;
    totalAmount: number;
  };
  whatsappUrl: string;
}

export interface StockConflictIssue {
  productId: number;
  name: string;
  requested: number;
  availableStock: number;
  reason: 'NOT_AVAILABLE' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK';
}
