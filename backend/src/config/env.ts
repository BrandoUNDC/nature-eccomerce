import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const INSECURE_DEV_JWT_SECRET = 'vereda_botica_natural_secret_2026_local_dev';
const INSECURE_PASSWORDS = new Set(['admin123', '123456', 'password', 'admin', '12345678']);

const booleanFromEnv = (defaultValue: boolean) =>
  z
    .preprocess((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') {
        const lower = val.trim().toLowerCase();
        if (lower === 'true' || lower === '1') return true;
        if (lower === 'false' || lower === '0') return false;
      }
      return defaultValue;
    }, z.boolean())
    .default(defaultValue);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DB_HOST: z.string().min(1).default('127.0.0.1'),
    DB_PORT: z.coerce.number().int().positive().default(3306),
    DB_USER: z.string().min(1).default('root'),
    DB_PASSWORD: z.string().default(''),
    DB_NAME: z.string().min(1).default('natural_ecommerce'),
    DB_SSL: booleanFromEnv(false),
    DB_SSL_REJECT_UNAUTHORIZED: booleanFromEnv(true),
    DB_AUTO_CREATE: booleanFromEnv(true),
    DB_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(50).default(10),
    JWT_SECRET: z.string().min(12).default(INSECURE_DEV_JWT_SECRET),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    ADMIN_INIT_EMAIL: z.string().email().default('admin@vereda.pe'),
    ADMIN_INIT_PASSWORD: z.string().min(6).default('admin123'),
    UPLOADS_DIR: z.string().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.NODE_ENV === 'production') {
      if (val.JWT_SECRET === INSECURE_DEV_JWT_SECRET || val.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message:
            'En producción JWT_SECRET debe ser una clave aleatoria segura de al menos 32 caracteres.',
        });
      }

      if (
        val.ADMIN_INIT_PASSWORD.length < 8 ||
        INSECURE_PASSWORDS.has(val.ADMIN_INIT_PASSWORD.toLowerCase())
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ADMIN_INIT_PASSWORD'],
          message:
            'En producción ADMIN_INIT_PASSWORD debe tener mínimo 8 caracteres y no usar claves por defecto.',
        });
      }

      if (val.CORS_ORIGIN.includes('*') || val.CORS_ORIGIN.includes('localhost')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGIN'],
          message:
            'En producción CORS_ORIGIN debe contener únicamente el dominio HTTPS real de tu frontend.',
        });
      }
    }
  });

export const env = envSchema.parse(process.env);
