import { NextFunction, Request, Response } from 'express';
import { AppError } from '../kernel/app-error';

interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  message: string;
  keyPrefix: string;
  enforceInTest?: boolean;
}

interface BucketEntry {
  timestamps: number[];
}

export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, BucketEntry>();

  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - options.windowMs;
    for (const [key, entry] of buckets.entries()) {
      entry.timestamps = entry.timestamps.filter((t) => t > cutoff);
      if (entry.timestamps.length === 0) {
        buckets.delete(key);
      }
    }
  }, Math.min(options.windowMs, 60_000));

  cleanupTimer.unref();

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    if (process.env.NODE_ENV === 'test' && !options.enforceInTest) {
      next();
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.keyPrefix}:${clientIp}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const entry = buckets.get(key) ?? { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader(
      'X-RateLimit-Remaining',
      String(Math.max(0, options.maxRequests - entry.timestamps.length - 1))
    );

    if (entry.timestamps.length >= options.maxRequests) {
      const oldest = entry.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      next(new AppError(options.message, 429, 'RATE_LIMITED'));
      return;
    }

    entry.timestamps.push(now);
    buckets.set(key, entry);
    next();
  };
}

export const apiGlobalLimiter = createRateLimiter({
  keyPrefix: 'api-global',
  windowMs: 60 * 1000,
  maxRequests: 180,
  message: 'Demasiadas solicitudes desde tu conexión. Espera un minuto e intenta nuevamente.',
});

export const authLoginLimiter = createRateLimiter({
  keyPrefix: 'auth-login',
  windowMs: 15 * 60 * 1000,
  maxRequests: 6,
  message: 'Demasiados intentos de inicio de sesión. Por seguridad, espera 15 minutos.',
});

export const checkoutOrderLimiter = createRateLimiter({
  keyPrefix: 'whatsapp-checkout',
  windowMs: 10 * 60 * 1000,
  maxRequests: 10,
  message: 'Has generado demasiados pedidos seguidos. Espera unos minutos antes de intentar de nuevo.',
});
