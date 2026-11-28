import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { AppError } from '../kernel/app-error';

export const JWT_ISSUER = 'vereda-botica-api';

export interface AdminTokenPayload {
  sub: number;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AdminTokenPayload;
    }
  }
}

function extractVerifiedAdmin(req: Request): AdminTokenPayload | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
    }) as unknown as AdminTokenPayload;
    return decoded;
  } catch {
    return null;
  }
}

export function requireAdminAuth(req: Request, _res: Response, next: NextFunction): void {
  const decoded = extractVerifiedAdmin(req);
  if (!decoded) {
    next(AppError.unauthorized('Tu sesión expiró o no es válida. Inicia sesión como administrador.'));
    return;
  }
  req.admin = decoded;
  next();
}

export function requireAdminWhenIncludeAll(req: Request, _res: Response, next: NextFunction): void {
  if (req.query.includeAll !== 'true') {
    next();
    return;
  }

  const decoded = extractVerifiedAdmin(req);
  if (!decoded) {
    next(AppError.unauthorized('Se requiere autenticación de administrador para consultar ítems ocultos.'));
    return;
  }
  req.admin = decoded;
  next();
}
