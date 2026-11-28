import fs from 'fs';
import path from 'path';
import express from 'express';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { closePool } from '../src/database/pool';
import { errorHandler } from '../src/shared/middlewares/error.middleware';
import { createRateLimiter } from '../src/shared/middlewares/rate-limit.middleware';
import { getUploadsRootDir } from '../src/shared/middlewares/upload.middleware';

const app = createApp();

describe('Security Hardening Suite', () => {
  afterAll(async () => {
    await closePool();
  });

  it('blocks anonymous visitors from enumerating hidden items via ?includeAll=true', async () => {
    const prodRes = await request(app).get('/api/catalog/products?includeAll=true');
    expect(prodRes.status).toBe(401);
    expect(prodRes.body.error.code).toBe('UNAUTHORIZED');

    const catRes = await request(app).get('/api/catalog/categories?includeAll=true');
    expect(catRes.status).toBe(401);
  });

  it('rejects spoofed non-image files disguised with image/jpeg MIME (magic-byte check)', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@vereda.pe', password: 'admin123' });
    const token = loginRes.body.token as string;

    const fakeHtmlPayload = Buffer.from('<html><script>alert(1)</script></html>', 'utf-8');

    const uploadRes = await request(app)
      .post('/api/catalog/products')
      .set('Authorization', `Bearer ${token}`)
      .field('categoryId', '1')
      .field('name', 'Archivo Malicioso')
      .field('presentation', '100 g')
      .field('price', '20')
      .field('stock', '5')
      .attach('image', fakeHtmlPayload, {
        filename: 'exploit.jpg',
        contentType: 'image/jpeg',
      });

    expect(uploadRes.status).toBe(400);
    expect(uploadRes.body.error.code).toBe('INVALID_IMAGE_CONTENT');
  });

  it('auto-converts oversized PNG uploads into resized .webp and removes orphan file on delete', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@vereda.pe', password: 'admin123' });
    const token = loginRes.body.token as string;

    const largePngBuffer = await sharp({
      create: {
        width: 1600,
        height: 2000,
        channels: 3,
        background: { r: 235, g: 229, b: 216 },
      },
    })
      .png()
      .toBuffer();

    const createRes = await request(app)
      .post('/api/catalog/products')
      .set('Authorization', `Bearer ${token}`)
      .field('categoryId', '1')
      .field('name', 'Test Producto WebP')
      .field('presentation', 'Frasco 100 ml')
      .field('price', '39')
      .field('stock', '8')
      .attach('image', largePngBuffer, {
        filename: 'foto-pesada-celular.png',
        contentType: 'image/png',
      });

    expect(createRes.status).toBe(201);
    const imageUrl = createRes.body.imageUrl as string;
    expect(imageUrl.endsWith('.webp')).toBe(true);

    const diskPath = path.join(getUploadsRootDir(), 'products', path.basename(imageUrl));
    expect(fs.existsSync(diskPath)).toBe(true);

    const metadata = await sharp(fs.readFileSync(diskPath)).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBe(900);

    // Delete product and confirm orphan .webp file is automatically removed from disk
    const delRes = await request(app)
      .delete(`/api/catalog/products/${createRes.body.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(fs.existsSync(diskPath)).toBe(false);
  });

  it('enforces strong password rules and allows changing & restoring admin password', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@vereda.pe', password: 'admin123' });
    const token = loginRes.body.token as string;

    // Reject weak password (digits only, no letters)
    const weakRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'admin123', newPassword: '123456789' });
    expect(weakRes.status).toBe(400);
    expect(weakRes.body.error.code).toBe('WEAK_PASSWORD');

    // Change to strong password, verify login, then restore local dev password
    const changeRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'admin123', newPassword: 'NuevaClaveSegura2026' });
    expect(changeRes.status).toBe(200);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@vereda.pe', password: 'NuevaClaveSegura2026' });
    expect(newLogin.status).toBe(200);

    // Restore dev password for local testing convenience
    const restoreRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${newLogin.body.token}`)
      .send({ currentPassword: 'NuevaClaveSegura2026', newPassword: 'admin123' });
    expect(restoreRes.status).toBe(200);
  });

  it('throttles brute-force floods with 429 RATE_LIMITED and Retry-After header', async () => {
    const miniApp = express();
    const strictLimiter = createRateLimiter({
      keyPrefix: 'test-brute',
      windowMs: 60_000,
      maxRequests: 2,
      message: 'Bloqueado por exceso de intentos',
      enforceInTest: true,
    });
    miniApp.post('/probe', strictLimiter, (_req, res) => res.json({ ok: true }));
    miniApp.use(errorHandler);

    const r1 = await request(miniApp).post('/probe');
    const r2 = await request(miniApp).post('/probe');
    const r3 = await request(miniApp).post('/probe');

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.headers['retry-after']).toBeDefined();
    expect(r3.body.error.code).toBe('RATE_LIMITED');
  });
});
