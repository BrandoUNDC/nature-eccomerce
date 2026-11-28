export type StockStatus = 'AVAILABLE' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  productCount?: number;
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
}
