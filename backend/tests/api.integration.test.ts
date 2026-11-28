import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { closePool, getPool } from '../src/database/pool';

const app = createApp();

describe('End-to-End API & MySQL Integration', () => {
  afterAll(async () => {
    await closePool();
  });

  it('verifies healthcheck, catalog listing, admin login, WhatsApp checkout and atomic stock confirmation', async () => {
    // 1. Healthcheck
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.database).toBe('connected');

    // 2. Public catalog
    const productsRes = await request(app).get('/api/catalog/products');
    expect(productsRes.status).toBe(200);
    expect(Array.isArray(productsRes.body)).toBe(true);
    expect(productsRes.body.length).toBeGreaterThanOrEqual(1);

    const targetProduct = productsRes.body.find((p: { stock: number }) => p.stock >= 5);
    expect(targetProduct).toBeDefined();
    const initialStock: number = targetProduct.stock;

    // 3. Admin Auth
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@vereda.pe', password: 'admin123' });
    expect(loginRes.status).toBe(200);
    const token: string = loginRes.body.token;
    expect(token).toBeTruthy();

    // 4. Update WhatsApp Settings from Admin
    const settingsRes = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        storeName: 'Vereda Botica Natural',
        storeSubtitle: 'Extractos puros, despensa orgánica y herbolaria contemporánea de origen peruano.',
        countryCode: '51',
        whatsappNumber: '987654321',
        currencySymbol: 'S/',
        whatsappGreeting: 'Hola, deseo realizar el siguiente pedido en Vereda Botica Natural',
        pickupAddress: 'Av. La Paz 642, Miraflores, Lima',
      });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.countryCode).toBe('51');
    expect(settingsRes.body.currencySymbol).toBe('S/');

    // 5. Customer WhatsApp Checkout (with optional name & RECOJO)
    const checkoutRes = await request(app)
      .post('/api/orders/whatsapp-checkout')
      .send({
        customerName: 'Valeria Mendoza',
        deliveryType: 'RECOJO',
        items: [{ productId: targetProduct.id, quantity: 2 }],
      });
    expect(checkoutRes.status).toBe(201);
    expect(checkoutRes.body.whatsappUrl).toContain('https://wa.me/51987654321?text=');
    const orderId: number = checkoutRes.body.order.id;

    // Stock should NOT be deducted yet while PENDIENTE
    const midProductRes = await request(app).get(`/api/catalog/products/${targetProduct.slug}`);
    expect(midProductRes.body.stock).toBe(initialStock);

    // 6. Admin confirms order -> Stock deducts atomically by 2
    const confirmRes = await request(app)
      .patch(`/api/orders/${orderId}/confirm`)
      .set('Authorization', `Bearer ${token}`);
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.status).toBe('CONFIRMADO');

    const afterConfirmRes = await request(app).get(`/api/catalog/products/${targetProduct.slug}`);
    expect(afterConfirmRes.body.stock).toBe(initialStock - 2);

    // 7. Restore product stock and remove test order so demo environment stays spotless
    const restoreRes = await request(app)
      .patch(`/api/catalog/products/${targetProduct.id}/stock`)
      .set('Authorization', `Bearer ${token}`)
      .send({ stock: initialStock });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.stock).toBe(initialStock);

    await getPool().query("DELETE FROM orders WHERE customer_name = 'Valeria Mendoza'");
  });
});
