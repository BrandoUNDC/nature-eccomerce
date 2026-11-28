import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { getPool } from './database/pool';
import { createAuthRouter } from './modules/auth/presentation/auth.routes';
import { createCatalogRouter } from './modules/catalog/presentation/catalog.routes';
import { createOrdersRouter } from './modules/orders/presentation/orders.routes';
import { createSettingsRouter } from './modules/settings/presentation/settings.routes';
import { errorHandler, requestLogger } from './shared/middlewares/error.middleware';
import { apiGlobalLimiter } from './shared/middlewares/rate-limit.middleware';
import {
  ensureUploadsDirectoryAndSeedAssets,
  getUploadsRootDir,
} from './shared/middlewares/upload.middleware';

export function createApp(): Express {
  const app = express();

  // Required behind Azure App Service / reverse proxies so req.ip reflects the real client IP
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      hsts:
        env.NODE_ENV === 'production'
          ? { maxAge: 31536000, includeSubDomains: true }
          : false,
    })
  );

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow server-to-server / healthchecks with no Origin header, and whitelisted browser origins
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true,
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(requestLogger);

  // Serve product images with strict anti-XSS / nosniff headers
  ensureUploadsDirectoryAndSeedAssets();
  app.use(
    '/uploads',
    express.static(getUploadsRootDir(), {
      maxAge: '30d',
      dotfiles: 'deny',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      },
    })
  );

  // Ultra-lightweight in-memory keep-alive endpoint for cron-job.org (0 DB queries, <0.1ms CPU)
  app.get('/api/ping', (_req, res) => {
    res.status(200).type('text/plain').send('ok');
  });

  // Healthcheck (RNF-08 + Azure App Service Health Check)
  app.get('/api/health', async (_req, res) => {
    try {
      await getPool().query('SELECT 1');
      res.json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'disconnected' });
    }
  });

  app.use('/api', apiGlobalLimiter);

  // Register domain modules
  app.use('/api/auth', createAuthRouter());
  app.use('/api/settings', createSettingsRouter());
  app.use('/api/catalog', createCatalogRouter());
  app.use('/api/orders', createOrdersRouter());

  app.use(errorHandler);
  return app;
}
