import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { env } from '../../config/env';
import { AppError } from '../kernel/app-error';

// Prevent libvips from keeping open file descriptors or accumulating RAM cache in long-running processes
sharp.cache(false);

declare global {
  namespace Express {
    interface Request {
      processedImageUrl?: string;
    }
  }
}

export function getUploadsRootDir(): string {
  if (env.UPLOADS_DIR && env.UPLOADS_DIR.trim().length > 0) {
    return path.resolve(env.UPLOADS_DIR.trim());
  }
  return path.resolve(__dirname, '../../../uploads');
}

export function ensureUploadsDirectoryAndSeedAssets(): string {
  const rootDir = getUploadsRootDir();
  const productsDir = path.join(rootDir, 'products');
  if (!fs.existsSync(productsDir)) {
    fs.mkdirSync(productsDir, { recursive: true });
  }

  // Copy bundled seed WebP images once when using an external persistent directory (e.g. /home/site/uploads on Azure)
  const bundledProductsDir = path.resolve(__dirname, '../../../uploads/products');
  if (bundledProductsDir !== productsDir && fs.existsSync(bundledProductsDir)) {
    for (const file of fs.readdirSync(bundledProductsDir)) {
      const target = path.join(productsDir, file);
      if (!fs.existsSync(target)) {
        fs.copyFileSync(path.join(bundledProductsDir, file), target);
      }
    }
  }

  return productsDir;
}

const uploadProductsDir = ensureUploadsDirectoryAndSeedAssets();

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const uploadProductImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024, // 8 MB input limit (compressed to ~50-90 KB WebP before saving)
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(new AppError('Solo se permiten fotografías JPG, PNG o WEBP.', 400, 'INVALID_IMAGE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

function hasValidImageMagicBytes(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return true;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return true;
  }

  // WEBP: "RIFF" .... "WEBP"
  return (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

export async function verifyAndOptimizeProductImage(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.file) {
    next();
    return;
  }

  if (!hasValidImageMagicBytes(req.file.buffer)) {
    next(
      new AppError(
        'El archivo subido no es una imagen auténtica (firma binaria inválida).',
        400,
        'INVALID_IMAGE_CONTENT'
      )
    );
    return;
  }

  const filename = `prod-${crypto.randomUUID()}.webp`;
  const outputPath = path.join(uploadProductsDir, filename);

  try {
    await sharp(req.file.buffer, { limitInputPixels: 40_000_000 })
      .rotate() // Auto-orients mobile EXIF rotation and strips GPS/EXIF metadata
      .resize({
        width: 900,
        height: 1125,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({
        quality: 82,
        effort: 4,
      })
      .toFile(outputPath);

    req.processedImageUrl = `/uploads/products/${filename}`;
    next();
  } catch {
    if (fs.existsSync(outputPath)) {
      await fs.promises.unlink(outputPath).catch(() => undefined);
    }
    next(
      new AppError(
        'No se pudo procesar la imagen subida. Verifica que el archivo no esté dañado.',
        400,
        'INVALID_IMAGE_CONTENT'
      )
    );
  }
}

export async function removeOrphanProductImageFile(
  imageUrl: string | null | undefined
): Promise<void> {
  if (!imageUrl || !imageUrl.startsWith('/uploads/products/prod-')) {
    return;
  }

  const basename = path.basename(imageUrl);
  const candidatePath = path.resolve(uploadProductsDir, basename);

  // Strict path confinement check
  if (!candidatePath.startsWith(path.resolve(uploadProductsDir) + path.sep)) {
    return;
  }

  if (fs.existsSync(candidatePath)) {
    await fs.promises.unlink(candidatePath).catch(() => undefined);
  }
}
