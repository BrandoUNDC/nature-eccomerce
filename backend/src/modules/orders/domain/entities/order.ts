export type OrderStatus = 'PENDIENTE' | 'CONFIRMADO' | 'CANCELADO';
export type DeliveryType = 'ENVIO' | 'RECOJO';

export interface OrderItem {
  id?: number;
  productId: number;
  productNameSnapshot: string;
  presentationSnapshot: string;
  unitPriceSnapshot: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: number;
  orderCode: string;
  customerName: string | null;
  deliveryType: DeliveryType | null;
  totalAmount: number;
  status: OrderStatus;
  whatsappUrl: string;
  items: OrderItem[];
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderableProductSnapshot {
  id: number;
  name: string;
  presentation: string;
  price: number;
  stock: number;
  isActive: boolean;
}
