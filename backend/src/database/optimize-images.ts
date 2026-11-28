import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { closePool, getPool } from './pool';
import { ensureUploadsDirectoryAndSeedAssets } from '../shared/middlewares/upload.middleware';

async function optimizeExistingUploads(): Promise<void> {
  const dir = ensureUploadsDirectoryAndSeedAssets();
  const files = fs.readdirSync(dir).filter((f) => /\.(jpg|jpeg|png)$/i.test(f));

  for (const file of files) {
    const src = path.join(dir, file);
    const oldKb = Math.round(fs.statSync(src).size / 1024);
    const base = path.basename(file, path.extname(file));
    const dst = path.join(dir, `${base}.webp`);

    await sharp(src)
      .rotate()
      .resize({ width: 900, height: 1125, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toFile(dst);

    const newKb = Math.round(fs.statSync(dst).size / 1024);
    fs.unlinkSync(src);
    console.log(`${file}: ${oldKb} KB -> ${base}.webp: ${newKb} KB`);
  }

  const pool = getPool();
  await pool.query(
    `UPDATE products
     SET image_url = REPLACE(REPLACE(REPLACE(image_url, '.jpg', '.webp'), '.jpeg', '.webp'), '.png', '.webp')
     WHERE image_url LIKE '/uploads/products/%'`
  );
  await closePool();
}

optimizeExistingUploads().catch(async (err) => {
  console.error('Image optimization failed:', err);
  await closePool();
  process.exit(1);
});
