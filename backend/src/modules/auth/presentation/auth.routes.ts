import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../../shared/kernel/app-error';
import { requireAdminAuth } from '../../../shared/middlewares/auth.middleware';
import { authLoginLimiter } from '../../../shared/middlewares/rate-limit.middleware';
import {
  ChangeAdminPasswordUseCase,
  LoginAdminUseCase,
} from '../application/use-cases/login-admin.use-case';
import {
  BcryptPasswordHasher,
  JwtTokenSigner,
  MysqlAdminRepository,
} from '../infrastructure/mysql-admin.repository';

const loginSchema = z.object({
  email: z.string().trim().email('Ingresa un correo electrónico válido.').max(140),
  password: z.string().min(4, 'Ingresa tu contraseña.').max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Ingresa tu contraseña actual.').max(128),
  newPassword: z
    .string()
    .min(8, 'La nueva contraseña debe tener mínimo 8 caracteres.')
    .max(128),
});

export function createAuthRouter(): Router {
  const router = Router();
  const adminRepo = new MysqlAdminRepository();
  const passwordHasher = new BcryptPasswordHasher();
  const loginUseCase = new LoginAdminUseCase(adminRepo, passwordHasher, new JwtTokenSigner());
  const changePasswordUseCase = new ChangeAdminPasswordUseCase(adminRepo, passwordHasher);

  router.post(
    '/login',
    authLoginLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const dto = loginSchema.parse(req.body);
        const result = await loginUseCase.execute(dto.email, dto.password);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/change-password',
    requireAdminAuth,
    authLoginLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!req.admin) {
          throw AppError.unauthorized();
        }
        const dto = changePasswordSchema.parse(req.body);
        await changePasswordUseCase.execute(req.admin.sub, dto.currentPassword, dto.newPassword);
        res.json({ updated: true });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/me', requireAdminAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.admin) {
        throw AppError.unauthorized();
      }
      const admin = await adminRepo.findById(req.admin.sub);
      if (!admin) {
        throw AppError.unauthorized('Usuario administrador no encontrado.');
      }
      res.json({
        id: admin.id,
        email: admin.email,
        name: admin.name,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
