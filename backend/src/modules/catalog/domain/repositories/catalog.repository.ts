import { Category, Product } from '../entities/catalog';

export interface ProductListFilters {
  categoryId?: number;
  search?: string;
  onlyActive: boolean;
}

export interface SaveCategoryData {
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
}

export interface SaveProductData {
  categoryId: number;
  name: string;
  slug: string;
  presentation: string;
  shortNote: string | null;
  description: string | null;
  benefits: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
  isFeatured: boolean;
  isActive: boolean;
}

export interface CatalogRepository {
  listCategories(onlyActive: boolean): Promise<Category[]>;
  findCategoryById(id: number): Promise<Category | null>;
  findCategoryBySlug(slug: string): Promise<Category | null>;
  createCategory(data: SaveCategoryData): Promise<Category>;
  updateCategory(id: number, data: Partial<SaveCategoryData>): Promise<Category>;
  countProductsInCategory(categoryId: number): Promise<number>;
  deleteCategory(id: number): Promise<void>;

  listProducts(filters: ProductListFilters): Promise<Product[]>;
  findProductById(id: number): Promise<Product | null>;
  findProductBySlug(slug: string): Promise<Product | null>;
  createProduct(data: SaveProductData): Promise<Product>;
  updateProduct(id: number, data: Partial<SaveProductData>): Promise<Product>;
  updateStock(id: number, stock: number): Promise<Product>;
  isProductReferencedInOrders(id: number): Promise<boolean>;
  deleteProduct(id: number): Promise<void>;
}
