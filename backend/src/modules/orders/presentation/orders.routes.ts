import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAdminAuth } from '../../../shared/middlewares/auth.middleware';
import { checkoutOrderLimiter } from '../../../shared/middlewares/rate-limit.middleware';
import { OrdersService } from '../application/use-cases/orders.use-cases';
import { OrderStatus } from '../domain/entities/order';
import { MysqlOrderRepository } from '../infrastructure/mysql-order.repository';

const sanitizePlainText = (raw: string) =>
  raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();

const whatsappCheckoutSchema = z.object({
  customerName: z
    .string()
    .max(100)
    .transform(sanitizePlainText)
    .nullable()
    .optional(),
  deliveryType: z.enum(['ENVIO', 'RECOJO']).nullable().optional(),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int().positive().max(500),
      })
    )
    .min(1, 'Agrega al menos un producto al carrito.')
    .max(50, 'Máximo 50 líneas distintas por pedido.'),
});

export function createOrdersRouter(): Router {
  const router = Router();
  const service = new OrdersService(new MysqlOrderRepository());

  router.post(
    '/whatsapp-checkout',
    checkoutOrderLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const dto = whatsappCheckoutSchema.parse(req.body);
        const result = await service.createWhatsAppOrder(dto);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/', requireAdminAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawStatus = req.query.status;
      const validStatuses: OrderStatus[] = ['PENDIENTE', 'CONFIRMADO', 'CANCELADO'];
      const status =
        typeof rawStatus === 'string' && validStatuses.includes(rawStatus as OrderStatus)
          ? (rawStatus as OrderStatus)
          : undefined;
      const orders = await service.listOrders(status);
      res.json(orders);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/:id/confirm',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = Number(req.params.id);
        const order = await service.confirmOrder(id);
        res.json(order);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/:id/cancel',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = Number(req.params.id);
        const order = await service.cancelOrder(id);
        res.json(order);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
