import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getPool, withTransaction } from '../../../database/pool';
import { AppError } from '../../../shared/kernel/app-error';
import {
  DeliveryType,
  Order,
  OrderableProductSnapshot,
  OrderItem,
  OrderStatus,
} from '../domain/entities/order';
import {
  CheckoutSettingsSnapshot,
  CreatePendingOrderInput,
  OrderRepository,
} from '../domain/repositories/order.repository';

interface OrderRow extends RowDataPacket {
  id: number;
  order_code: string;
  customer_name: string | null;
  delivery_type: DeliveryType | null;
  total_amount: number;
  status: OrderStatus;
  whatsapp_url: string;
  created_at: Date;
  updated_at: Date;
}

interface OrderItemRow extends RowDataPacket {
  id: number;
  order_id: number;
  product_id: number;
  product_name_snapshot: string;
  presentation_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  subtotal: number;
}

export class MysqlOrderRepository implements OrderRepository {
  async getCheckoutSettings(): Promise<CheckoutSettingsSnapshot> {
    const [rows] = await getPool().query<RowDataPacket[]>(
      'SELECT country_code, whatsapp_number, currency_symbol, whatsapp_greeting FROM store_settings WHERE id = 1 LIMIT 1'
    );
    const row = rows[0];
    if (!row) {
      return {
        countryCode: '51',
        whatsappNumber: '987654321',
        currencySymbol: 'S/',
        whatsappGreeting: 'Hola, deseo realizar el siguiente pedido en la tienda',
      };
    }
    return {
      countryCode: String(row.country_code),
      whatsappNumber: String(row.whatsapp_number),
      currencySymbol: String(row.currency_symbol),
      whatsappGreeting: String(row.whatsapp_greeting),
    };
  }

  async findProductsByIds(ids: number[]): Promise<OrderableProductSnapshot[]> {
    if (ids.length === 0) return [];
    const placeholders = ids.map(() => '?').join(',');
    const [rows] = await getPool().query<RowDataPacket[]>(
      `SELECT p.id, p.name, p.presentation, p.price, p.stock, (p.is_active = 1 AND c.is_active = 1) AS is_active
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE p.id IN (${placeholders})`,
      ids
    );
    return rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      presentation: String(r.presentation),
      price: Number(r.price),
      stock: Number(r.stock),
      isActive: Boolean(r.is_active),
    }));
  }

  async createPendingOrder(data: CreatePendingOrderInput): Promise<Order> {
    const orderId = await withTransaction(async (conn) => {
      const tempCode = `TMP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const [res] = await conn.query<ResultSetHeader>(
        `INSERT INTO orders (order_code, customer_name, delivery_type, total_amount, status, whatsapp_url)
         VALUES (?, ?, ?, ?, 'PENDIENTE', '')`,
        [tempCode, data.customerName, data.deliveryType, data.totalAmount]
      );

      const insertedId = res.insertId;
      const finalCode = `PN-${String(insertedId).padStart(4, '0')}`;
      const whatsappUrl = data.buildUrl(finalCode);

      await conn.query('UPDATE orders SET order_code = ?, whatsapp_url = ? WHERE id = ?', [
        finalCode,
        whatsappUrl,
        insertedId,
      ]);

      for (const item of data.items) {
        await conn.query(
          `INSERT INTO order_items
            (order_id, product_id, product_name_snapshot, presentation_snapshot, unit_price_snapshot, quantity, subtotal)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            insertedId,
            item.productId,
            item.productNameSnapshot,
            item.presentationSnapshot,
            item.unitPriceSnapshot,
            item.quantity,
            item.subtotal,
          ]
        );
      }

      return insertedId;
    });

    const created = await this.findOrderById(orderId);
    return created!;
  }

  async listOrders(status?: OrderStatus): Promise<Order[]> {
    const params: unknown[] = [];
    const whereClause = status ? 'WHERE status = ?' : '';
    if (status) params.push(status);

    const [orderRows] = await getPool().query<OrderRow[]>(
      `SELECT * FROM orders ${whereClause} ORDER BY created_at DESC LIMIT 200`,
      params
    );

    if (orderRows.length === 0) return [];

    const orderIds = orderRows.map((o) => o.id);
    const placeholders = orderIds.map(() => '?').join(',');
    const [itemRows] = await getPool().query<OrderItemRow[]>(
      `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`,
      orderIds
    );

    const itemsByOrder = new Map<number, OrderItem[]>();
    for (const row of itemRows) {
      const list = itemsByOrder.get(row.order_id) ?? [];
      list.push({
        id: row.id,
        productId: row.product_id,
        productNameSnapshot: row.product_name_snapshot,
        presentationSnapshot: row.presentation_snapshot,
        unitPriceSnapshot: Number(row.unit_price_snapshot),
        quantity: Number(row.quantity),
        subtotal: Number(row.subtotal),
      });
      itemsByOrder.set(row.order_id, list);
    }

    return orderRows.map((o) => ({
      id: o.id,
      orderCode: o.order_code,
      customerName: o.customer_name,
      deliveryType: o.delivery_type,
      totalAmount: Number(o.total_amount),
      status: o.status,
      whatsappUrl: o.whatsapp_url,
      items: itemsByOrder.get(o.id) ?? [],
      createdAt: o.created_at,
      updatedAt: o.updated_at,
    }));
  }

  async findOrderById(id: number): Promise<Order | null> {
    const [orderRows] = await getPool().query<OrderRow[]>(
      'SELECT * FROM orders WHERE id = ? LIMIT 1',
      [id]
    );
    const order = orderRows[0];
    if (!order) return null;

    const [itemRows] = await getPool().query<OrderItemRow[]>(
      'SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC',
      [id]
    );

    return {
      id: order.id,
      orderCode: order.order_code,
      customerName: order.customer_name,
      deliveryType: order.delivery_type,
      totalAmount: Number(order.total_amount),
      status: order.status,
      whatsappUrl: order.whatsapp_url,
      items: itemRows.map((row) => ({
        id: row.id,
        productId: row.product_id,
        productNameSnapshot: row.product_name_snapshot,
        presentationSnapshot: row.presentation_snapshot,
        unitPriceSnapshot: Number(row.unit_price_snapshot),
        quantity: Number(row.quantity),
        subtotal: Number(row.subtotal),
      })),
      createdAt: order.created_at,
      updatedAt: order.updated_at,
    };
  }

  async confirmOrderAndDeductStock(orderId: number): Promise<Order> {
    await withTransaction(async (conn) => {
      const [orderRows] = await conn.query<OrderRow[]>(
        'SELECT * FROM orders WHERE id = ? FOR UPDATE',
        [orderId]
      );
      const order = orderRows[0];
      if (!order) {
        throw AppError.notFound('Pedido no encontrado.');
      }
      if (order.status !== 'PENDIENTE') {
        throw AppError.conflict(
          `El pedido ${order.order_code} ya fue ${order.status.toLowerCase()}.`,
          'INVALID_ORDER_STATE'
        );
      }

      const [items] = await conn.query<OrderItemRow[]>(
        'SELECT * FROM order_items WHERE order_id = ?',
        [orderId]
      );

      for (const item of items) {
        const [prodRows] = await conn.query<RowDataPacket[]>(
          'SELECT id, name, stock FROM products WHERE id = ? FOR UPDATE',
          [item.product_id]
        );
        const prod = prodRows[0];
        if (!prod || Number(prod.stock) < Number(item.quantity)) {
          const available = prod ? Number(prod.stock) : 0;
          throw AppError.conflict(
            `Stock insuficiente para "${item.product_name_snapshot}": requiere ${item.quantity}, disponible ${available}.`,
            'INSUFFICIENT_STOCK_ON_CONFIRM'
          );
        }

        await conn.query('UPDATE products SET stock = stock - ? WHERE id = ?', [
          item.quantity,
          item.product_id,
        ]);
      }

      await conn.query("UPDATE orders SET status = 'CONFIRMADO' WHERE id = ?", [orderId]);
    });

    const updated = await this.findOrderById(orderId);
    return updated!;
  }

  async cancelOrder(orderId: number): Promise<Order> {
    await getPool().query("UPDATE orders SET status = 'CANCELADO' WHERE id = ?", [orderId]);
    const updated = await this.findOrderById(orderId);
    return updated!;
  }
}
