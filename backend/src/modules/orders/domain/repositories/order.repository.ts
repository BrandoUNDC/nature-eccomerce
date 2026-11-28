import { DeliveryType, Order, OrderableProductSnapshot, OrderItem, OrderStatus } from '../entities/order';

export interface CheckoutSettingsSnapshot {
  countryCode: string;
  whatsappNumber: string;
  currencySymbol: string;
  whatsappGreeting: string;
}

export interface CreatePendingOrderInput {
  customerName: string | null;
  deliveryType: DeliveryType | null;
  totalAmount: number;
  items: OrderItem[];
  buildUrl: (orderCode: string) => string;
}

export interface OrderRepository {
  getCheckoutSettings(): Promise<CheckoutSettingsSnapshot>;
  findProductsByIds(ids: number[]): Promise<OrderableProductSnapshot[]>;
  createPendingOrder(data: CreatePendingOrderInput): Promise<Order>;
  listOrders(status?: OrderStatus): Promise<Order[]>;
  findOrderById(id: number): Promise<Order | null>;
  confirmOrderAndDeductStock(orderId: number): Promise<Order>;
  cancelOrder(orderId: number): Promise<Order>;
}
