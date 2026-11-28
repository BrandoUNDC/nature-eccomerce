import { AppError } from '../../../../shared/kernel/app-error';

export type StockStatus = 'AVAILABLE' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  productCount?: number;
  createdAt: Date;
}

export interface Product {
  id: number;
  categoryId: number;
  categoryName?: string;
  name: string;
  slug: string;
  presentation: string;
  shortNote: string | null;
  description: string | null;
  benefits: string | null;
  price: number;
  stock: number;
  stockStatus: StockStatus;
  imageUrl: string | null;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function computeStockStatus(stock: number): StockStatus {
  if (stock <= 0) return 'OUT_OF_STOCK';
  if (stock <= 5) return 'LOW_STOCK';
  return 'AVAILABLE';
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function assertValidProductNumbers(price: number, stock: number): void {
  if (!Number.isFinite(price) || price <= 0) {
    throw new AppError('El precio debe ser mayor a 0.', 400, 'INVALID_PRICE');
  }
  if (!Number.isInteger(stock) || stock < 0) {
    throw new AppError('El stock debe ser un número entero mayor o igual a 0.', 400, 'INVALID_STOCK');
  }
}
