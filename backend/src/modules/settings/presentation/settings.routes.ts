import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAdminAuth } from '../../../shared/middlewares/auth.middleware';
import {
  GetPublicSettingsUseCase,
  UpdateSettingsUseCase,
} from '../application/use-cases/settings.use-cases';
import { MysqlSettingsRepository } from '../infrastructure/mysql-settings.repository';

const updateSettingsSchema = z.object({
  storeName: z.string().min(2, 'Ingresa el nombre de la tienda.').max(100),
  storeSubtitle: z.string().max(180).default(''),
  countryCode: z.string().min(1, 'Ingresa el prefijo del país.').max(6),
  whatsappNumber: z.string().min(6, 'Ingresa el número de WhatsApp.').max(20),
  currencySymbol: z.string().min(1, 'Ingresa el símbolo de moneda.').max(8),
  whatsappGreeting: z.string().min(4, 'Ingresa un saludo inicial.').max(200),
  pickupAddress: z.string().max(200).nullable().optional(),
});

export function createSettingsRouter(): Router {
  const router = Router();
  const repo = new MysqlSettingsRepository();
  const getPublicUseCase = new GetPublicSettingsUseCase(repo);
  const updateUseCase = new UpdateSettingsUseCase(repo);

  router.get('/public', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const settings = await getPublicUseCase.execute();
      res.json(settings);
    } catch (err) {
      next(err);
    }
  });

  router.get('/', requireAdminAuth, async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const settings = await repo.getSettings();
      res.json(settings);
    } catch (err) {
      next(err);
    }
  });

  router.put('/', requireAdminAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const dto = updateSettingsSchema.parse(req.body);
      const updated = await updateUseCase.execute({
        storeName: dto.storeName,
        storeSubtitle: dto.storeSubtitle,
        countryCode: dto.countryCode,
        whatsappNumber: dto.whatsappNumber,
        currencySymbol: dto.currencySymbol,
        whatsappGreeting: dto.whatsappGreeting,
        pickupAddress: dto.pickupAddress ?? null,
      });
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
