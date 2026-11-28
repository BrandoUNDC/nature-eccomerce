import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import {
  requireAdminAuth,
  requireAdminWhenIncludeAll,
} from '../../../shared/middlewares/auth.middleware';
import {
  removeOrphanProductImageFile,
  uploadProductImage,
  verifyAndOptimizeProductImage,
} from '../../../shared/middlewares/upload.middleware';
import { CatalogService } from '../application/use-cases/catalog.use-cases';
import { MysqlCatalogRepository } from '../infrastructure/mysql-catalog.repository';

const categorySchema = z.object({
  name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres.').max(80),
  description: z.string().trim().max(240).nullable().optional(),
  isActive: z.boolean().optional(),
});

const parseBooleanField = (val: unknown): boolean | undefined => {
  if (typeof val === 'boolean') return val;
  if (val === 'true' || val === '1') return true;
  if (val === 'false' || val === '0') return false;
  return undefined;
};

const createProductSchema = z.object({
  categoryId: z.coerce.number().int().positive('Selecciona una categoría.'),
  name: z.string().trim().min(2, 'Ingresa el nombre del producto.').max(120),
  presentation: z.string().trim().min(1, 'Ingresa la presentación (ej. Frasco 250 ml).').max(60),
  shortNote: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  benefits: z.string().trim().max(255).nullable().optional(),
  price: z.coerce.number().positive('El precio debe ser mayor a 0.').max(99999),
  stock: z.coerce.number().int().min(0, 'El stock no puede ser negativo.').max(99999),
  imageUrl: z.string().trim().max(255).nullable().optional(),
  isFeatured: z.preprocess(parseBooleanField, z.boolean().optional()),
  isActive: z.preprocess(parseBooleanField, z.boolean().optional()),
});

const updateProductSchema = createProductSchema.partial();

const stockSchema = z.object({
  stock: z.coerce.number().int().min(0, 'El stock debe ser un entero mayor o igual a 0.').max(99999),
});

export function createCatalogRouter(): Router {
  const router = Router();
  const service = new CatalogService(new MysqlCatalogRepository());

  // --- Categories ---
  router.get(
    '/categories',
    requireAdminWhenIncludeAll,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const includeAll = req.query.includeAll === 'true' && Boolean(req.admin);
        const categories = await service.listCategories(!includeAll);
        res.json(categories);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/categories',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const dto = categorySchema.parse(req.body);
        const created = await service.createCategory(dto);
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/categories/:id',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = Number(req.params.id);
        const dto = categorySchema.partial().parse(req.body);
        const updated = await service.updateCategory(id, dto);
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/categories/:id',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = Number(req.params.id);
        await service.deleteCategory(id);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    }
  );

  // --- Products ---
  router.get(
    '/products',
    requireAdminWhenIncludeAll,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const includeAll = req.query.includeAll === 'true' && Boolean(req.admin);
        const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
        const search =
          typeof req.query.search === 'string' ? req.query.search.slice(0, 100) : undefined;

        const products = await service.listProducts({
          categoryId: Number.isFinite(categoryId) ? categoryId : undefined,
          search,
          onlyActive: !includeAll,
        });
        res.json(products);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/products/:slug',
    requireAdminWhenIncludeAll,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const includeAll = req.query.includeAll === 'true' && Boolean(req.admin);
        const product = await service.getProductBySlug(req.params.slug, !includeAll);
        res.json(product);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/products',
    requireAdminAuth,
    uploadProductImage.single('image'),
    verifyAndOptimizeProductImage,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const dto = createProductSchema.parse(req.body);
        const uploadedUrl = req.processedImageUrl ?? dto.imageUrl;
        const created = await service.createProduct({
          ...dto,
          imageUrl: uploadedUrl ?? null,
        });
        res.status(201).json(created);
      } catch (err) {
        if (req.processedImageUrl) {
          await removeOrphanProductImageFile(req.processedImageUrl);
        }
        next(err);
      }
    }
  );

  router.patch(
    '/products/:id',
    requireAdminAuth,
    uploadProductImage.single('image'),
    verifyAndOptimizeProductImage,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = Number(req.params.id);
        const dto = updateProductSchema.parse(req.body);
        const uploadedUrl = req.processedImageUrl ?? dto.imageUrl;

        const { product, replacedImageUrl } = await service.updateProduct(id, {
          ...dto,
          ...(uploadedUrl !== undefined ? { imageUrl: uploadedUrl } : {}),
        });

        if (replacedImageUrl) {
          await removeOrphanProductImageFile(replacedImageUrl);
        }

        res.json(product);
      } catch (err) {
        if (req.processedImageUrl) {
          await removeOrphanProductImageFile(req.processedImageUrl);
        }
        next(err);
      }
    }
  );

  router.patch(
    '/products/:id/stock',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = Number(req.params.id);
        const dto = stockSchema.parse(req.body);
        const updated = await service.updateStock(id, dto.stock);
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/products/:id',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = Number(req.params.id);
        const result = await service.deleteProduct(id);
        if (result.deleted && result.removedImageUrl) {
          await removeOrphanProductImageFile(result.removedImageUrl);
        }
        res.json({ deleted: result.deleted, deactivated: result.deactivated });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
