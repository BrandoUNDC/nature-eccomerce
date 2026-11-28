import { AppError } from '../../../../shared/kernel/app-error';
import { DeliveryType, Order, OrderItem, OrderStatus } from '../../domain/entities/order';
import { OrderRepository } from '../../domain/repositories/order.repository';
import { buildWhatsAppCheckoutUrl } from '../../domain/whatsapp-formatter';

export interface CheckoutCartItemInput {
  productId: number;
  quantity: number;
}

export class OrdersService {
  constructor(private readonly repo: OrderRepository) {}

  async createWhatsAppOrder(input: {
    customerName?: string | null;
    deliveryType?: DeliveryType | null;
    items: CheckoutCartItemInput[];
  }): Promise<{ order: Order; whatsappUrl: string }> {
    if (!input.items || input.items.length === 0) {
      throw new AppError('El carrito está vacío.', 400, 'EMPTY_CART');
    }

    const settings = await this.repo.getCheckoutSettings();
    const cleanPhone = settings.whatsappNumber.replace(/\D/g, '');
    if (cleanPhone.length < 6) {
      throw new AppError(
        'La tienda aún no tiene configurado un número de WhatsApp para recibir pedidos.',
        400,
        'WHATSAPP_NOT_CONFIGURED'
      );
    }

    // Consolidate duplicate product IDs
    const qtyByProduct = new Map<number, number>();
    for (const line of input.items) {
      if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
        throw new AppError('Cantidad inválida en el carrito.', 400, 'INVALID_QUANTITY');
      }
      qtyByProduct.set(line.productId, (qtyByProduct.get(line.productId) ?? 0) + line.quantity);
    }

    const productIds = Array.from(qtyByProduct.keys());
    const dbProducts = await this.repo.findProductsByIds(productIds);
    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    const stockIssues: Array<{
      productId: number;
      name: string;
      requested: number;
      availableStock: number;
      reason: 'NOT_AVAILABLE' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK';
    }> = [];

    const orderItems: OrderItem[] = [];
    let totalAmount = 0;

    for (const [productId, quantity] of qtyByProduct.entries()) {
      const product = productMap.get(productId);
      if (!product || !product.isActive) {
        stockIssues.push({
          productId,
          name: product?.name ?? `Producto #${productId}`,
          requested: quantity,
          availableStock: 0,
          reason: 'NOT_AVAILABLE',
        });
        continue;
      }

      if (product.stock === 0) {
        stockIssues.push({
          productId,
          name: product.name,
          requested: quantity,
          availableStock: 0,
          reason: 'OUT_OF_STOCK',
        });
        continue;
      }

      if (quantity > product.stock) {
        stockIssues.push({
          productId,
          name: product.name,
          requested: quantity,
          availableStock: product.stock,
          reason: 'INSUFFICIENT_STOCK',
        });
        continue;
      }

      const subtotal = Math.round(product.price * quantity * 100) / 100;
      totalAmount = Math.round((totalAmount + subtotal) * 100) / 100;

      orderItems.push({
        productId: product.id,
        productNameSnapshot: product.name,
        presentationSnapshot: product.presentation,
        unitPriceSnapshot: product.price,
        quantity,
        subtotal,
      });
    }

    if (stockIssues.length > 0) {
      throw AppError.conflict(
        'Algunos productos de tu carrito cambiaron de stock. Revisa las cantidades disponibles.',
        'STOCK_CONFLICT',
        { stockIssues }
      );
    }

    const customerName = input.customerName?.trim() ? input.customerName.trim() : null;
    const deliveryType = input.deliveryType ?? null;

    const order = await this.repo.createPendingOrder({
      customerName,
      deliveryType,
      totalAmount,
      items: orderItems,
      buildUrl: (orderCode: string) =>
        buildWhatsAppCheckoutUrl({
          countryCode: settings.countryCode,
          whatsappNumber: settings.whatsappNumber,
          greeting: settings.whatsappGreeting,
          currencySymbol: settings.currencySymbol,
          orderCode,
          customerName,
          deliveryType,
          items: orderItems.map((i) => ({
            name: i.productNameSnapshot,
            presentation: i.presentationSnapshot,
            quantity: i.quantity,
            subtotal: i.subtotal,
          })),
          totalAmount,
        }),
    });

    return {
      order,
      whatsappUrl: order.whatsappUrl,
    };
  }

  async listOrders(status?: OrderStatus): Promise<Order[]> {
    return this.repo.listOrders(status);
  }

  async confirmOrder(orderId: number): Promise<Order> {
    const existing = await this.repo.findOrderById(orderId);
    if (!existing) {
      throw AppError.notFound('Pedido no encontrado.');
    }
    if (existing.status !== 'PENDIENTE') {
      throw AppError.conflict(
        `El pedido ${existing.orderCode} ya fue ${existing.status.toLowerCase()} anteriormente.`,
        'INVALID_ORDER_STATE'
      );
    }
    return this.repo.confirmOrderAndDeductStock(orderId);
  }

  async cancelOrder(orderId: number): Promise<Order> {
    const existing = await this.repo.findOrderById(orderId);
    if (!existing) {
      throw AppError.notFound('Pedido no encontrado.');
    }
    if (existing.status !== 'PENDIENTE') {
      throw AppError.conflict(
        `El pedido ${existing.orderCode} ya está en estado ${existing.status.toLowerCase()}.`,
        'INVALID_ORDER_STATE'
      );
    }
    return this.repo.cancelOrder(orderId);
  }
}
