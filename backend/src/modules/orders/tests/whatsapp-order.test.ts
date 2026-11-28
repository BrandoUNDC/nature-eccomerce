import { describe, expect, it } from 'vitest';
import { OrdersService } from '../application/use-cases/orders.use-cases';
import { Order, OrderableProductSnapshot } from '../domain/entities/order';
import { OrderRepository } from '../domain/repositories/order.repository';
import { buildWhatsAppCheckoutUrl } from '../domain/whatsapp-formatter';

function createFakeOrderRepo(products: OrderableProductSnapshot[]): OrderRepository {
  let savedOrder: Order | null = null;
  return {
    async getCheckoutSettings() {
      return {
        countryCode: '51',
        whatsappNumber: '999888777',
        currencySymbol: 'S/',
        whatsappGreeting: 'Hola, quiero pedir',
      };
    },
    async findProductsByIds(ids: number[]) {
      return products.filter((p) => ids.includes(p.id));
    },
    async createPendingOrder(data) {
      const code = 'PN-0001';
      savedOrder = {
        id: 1,
        orderCode: code,
        customerName: data.customerName,
        deliveryType: data.deliveryType,
        totalAmount: data.totalAmount,
        status: 'PENDIENTE',
        whatsappUrl: data.buildUrl(code),
        items: data.items,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      return savedOrder;
    },
    async listOrders() {
      return savedOrder ? [savedOrder] : [];
    },
    async findOrderById(id: number) {
      return savedOrder && savedOrder.id === id ? savedOrder : null;
    },
    async confirmOrderAndDeductStock() {
      savedOrder = { ...savedOrder!, status: 'CONFIRMADO' };
      return savedOrder;
    },
    async cancelOrder() {
      savedOrder = { ...savedOrder!, status: 'CANCELADO' };
      return savedOrder;
    },
  };
}

describe('Orders & WhatsApp Checkout Rules', () => {
  it('builds a clean wa.me link with prefix 51, S/ currency, and optional customer fields', () => {
    const url = buildWhatsAppCheckoutUrl({
      countryCode: '51',
      whatsappNumber: '987 654 321',
      greeting: 'Hola, deseo realizar un pedido',
      currencySymbol: 'S/',
      orderCode: 'PN-0007',
      customerName: 'Lucía Paredes',
      deliveryType: 'ENVIO',
      items: [{ name: 'Miel Cruda', presentation: '500 g', quantity: 2, subtotal: 72 }],
      totalAmount: 72,
    });

    expect(url.startsWith('https://wa.me/51987654321?text=')).toBe(true);
    const decoded = decodeURIComponent(url.split('?text=')[1]);
    expect(decoded).toContain('PN-0007');
    expect(decoded).toContain('2x Miel Cruda (500 g) — S/ 72.00');
    expect(decoded).toContain('*Total: S/ 72.00*');
    expect(decoded).toContain('Cliente: Lucía Paredes');
    expect(decoded).toContain('Entrega: Envío a domicilio');
  });

  it('works cleanly when optional customerName and deliveryType are omitted', () => {
    const url = buildWhatsAppCheckoutUrl({
      countryCode: '51',
      whatsappNumber: '987654321',
      greeting: 'Hola',
      currencySymbol: 'S/',
      orderCode: 'PN-0008',
      items: [{ name: 'Magnesio', presentation: '250 g', quantity: 1, subtotal: 64 }],
      totalAmount: 64,
    });
    const decoded = decodeURIComponent(url.split('?text=')[1]);
    expect(decoded).not.toContain('Cliente:');
    expect(decoded).not.toContain('Entrega:');
  });

  it('rejects checkout with 409 STOCK_CONFLICT when requested quantity exceeds real stock (RN-03)', async () => {
    const repo = createFakeOrderRepo([
      {
        id: 10,
        name: 'Aceite de Copaiba',
        presentation: '50 ml',
        price: 45,
        stock: 2,
        isActive: true,
      },
    ]);
    const service = new OrdersService(repo);

    await expect(
      service.createWhatsAppOrder({
        items: [{ productId: 10, quantity: 3 }],
      })
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'STOCK_CONFLICT',
    });
  });

  it('prevents confirming an already confirmed or cancelled order (RN-06)', async () => {
    const repo = createFakeOrderRepo([
      {
        id: 10,
        name: 'Aceite de Copaiba',
        presentation: '50 ml',
        price: 45,
        stock: 5,
        isActive: true,
      },
    ]);
    const service = new OrdersService(repo);
    const { order } = await service.createWhatsAppOrder({
      items: [{ productId: 10, quantity: 2 }],
    });

    await service.confirmOrder(order.id);
    await expect(service.confirmOrder(order.id)).rejects.toMatchObject({
      statusCode: 409,
      code: 'INVALID_ORDER_STATE',
    });
  });
});
