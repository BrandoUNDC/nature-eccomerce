import { AppError } from '../../../../shared/kernel/app-error';
import {
  assertValidProductNumbers,
  Category,
  Product,
  slugify,
} from '../../domain/entities/catalog';
import {
  CatalogRepository,
  ProductListFilters,
} from '../../domain/repositories/catalog.repository';

export class CatalogService {
  constructor(private readonly repo: CatalogRepository) {}

  async listCategories(onlyActive: boolean): Promise<Category[]> {
    return this.repo.listCategories(onlyActive);
  }

  async createCategory(input: {
    name: string;
    description?: string | null;
    isActive?: boolean;
  }): Promise<Category> {
    const baseSlug = slugify(input.name);
    if (!baseSlug) {
      throw new AppError('Nombre de categoría inválido.', 400);
    }
    const existing = await this.repo.findCategoryBySlug(baseSlug);
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    return this.repo.createCategory({
      name: input.name.trim(),
      slug,
      description: input.description?.trim() || null,
      isActive: input.isActive ?? true,
    });
  }

  async updateCategory(
    id: number,
    input: { name?: string; description?: string | null; isActive?: boolean }
  ): Promise<Category> {
    const current = await this.repo.findCategoryById(id);
    if (!current) {
      throw AppError.notFound('Categoría no encontrada.');
    }

    let slug = current.slug;
    if (input.name && input.name.trim() !== current.name) {
      const candidate = slugify(input.name);
      const conflict = await this.repo.findCategoryBySlug(candidate);
      slug = conflict && conflict.id !== id ? `${candidate}-${id}` : candidate;
    }

    return this.repo.updateCategory(id, {
      name: input.name?.trim() ?? current.name,
      slug,
      description: input.description !== undefined ? input.description?.trim() || null : current.description,
      isActive: input.isActive ?? current.isActive,
    });
  }

  async deleteCategory(id: number): Promise<void> {
    const current = await this.repo.findCategoryById(id);
    if (!current) {
      throw AppError.notFound('Categoría no encontrada.');
    }
    const count = await this.repo.countProductsInCategory(id);
    if (count > 0) {
      throw AppError.conflict(
        `No se puede eliminar esta categoría porque tiene ${count} producto(s) asociado(s). Puedes desactivarla.`
      );
    }
    await this.repo.deleteCategory(id);
  }

  async listProducts(filters: ProductListFilters): Promise<Product[]> {
    return this.repo.listProducts(filters);
  }

  async getProductBySlug(slug: string, onlyActive: boolean): Promise<Product> {
    const product = await this.repo.findProductBySlug(slug);
    if (!product || (onlyActive && !product.isActive)) {
      throw AppError.notFound('Producto no encontrado.');
    }
    return product;
  }

  async createProduct(input: {
    categoryId: number;
    name: string;
    presentation: string;
    shortNote?: string | null;
    description?: string | null;
    benefits?: string | null;
    price: number;
    stock: number;
    imageUrl?: string | null;
    isFeatured?: boolean;
    isActive?: boolean;
  }): Promise<Product> {
    assertValidProductNumbers(input.price, input.stock);

    const category = await this.repo.findCategoryById(input.categoryId);
    if (!category) {
      throw AppError.notFound('La categoría seleccionada no existe.');
    }

    const baseSlug = slugify(`${input.name}-${input.presentation}`);
    const existing = await this.repo.findProductBySlug(baseSlug);
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    return this.repo.createProduct({
      categoryId: input.categoryId,
      name: input.name.trim(),
      slug,
      presentation: input.presentation.trim(),
      shortNote: input.shortNote?.trim() || null,
      description: input.description?.trim() || null,
      benefits: input.benefits?.trim() || null,
      price: Math.round(input.price * 100) / 100,
      stock: input.stock,
      imageUrl: input.imageUrl?.trim() || null,
      isFeatured: input.isFeatured ?? false,
      isActive: input.isActive ?? true,
    });
  }

  async updateProduct(
    id: number,
    input: {
      categoryId?: number;
      name?: string;
      presentation?: string;
      shortNote?: string | null;
      description?: string | null;
      benefits?: string | null;
      price?: number;
      stock?: number;
      imageUrl?: string | null;
      isFeatured?: boolean;
      isActive?: boolean;
    }
  ): Promise<{ product: Product; replacedImageUrl: string | null }> {
    const current = await this.repo.findProductById(id);
    if (!current) {
      throw AppError.notFound('Producto no encontrado.');
    }

    const nextPrice = input.price ?? current.price;
    const nextStock = input.stock ?? current.stock;
    assertValidProductNumbers(nextPrice, nextStock);

    if (input.categoryId !== undefined && input.categoryId !== current.categoryId) {
      const cat = await this.repo.findCategoryById(input.categoryId);
      if (!cat) {
        throw AppError.notFound('La categoría seleccionada no existe.');
      }
    }

    const nextName = input.name?.trim() ?? current.name;
    const nextPresentation = input.presentation?.trim() ?? current.presentation;
    let slug = current.slug;
    if (nextName !== current.name || nextPresentation !== current.presentation) {
      const candidate = slugify(`${nextName}-${nextPresentation}`);
      const conflict = await this.repo.findProductBySlug(candidate);
      slug = conflict && conflict.id !== id ? `${candidate}-${id}` : candidate;
    }

    const nextImageUrl =
      input.imageUrl !== undefined ? input.imageUrl?.trim() || null : current.imageUrl;
    const replacedImageUrl =
      current.imageUrl && nextImageUrl !== current.imageUrl ? current.imageUrl : null;

    const product = await this.repo.updateProduct(id, {
      categoryId: input.categoryId ?? current.categoryId,
      name: nextName,
      slug,
      presentation: nextPresentation,
      shortNote: input.shortNote !== undefined ? input.shortNote?.trim() || null : current.shortNote,
      description:
        input.description !== undefined ? input.description?.trim() || null : current.description,
      benefits: input.benefits !== undefined ? input.benefits?.trim() || null : current.benefits,
      price: Math.round(nextPrice * 100) / 100,
      stock: nextStock,
      imageUrl: nextImageUrl,
      isFeatured: input.isFeatured ?? current.isFeatured,
      isActive: input.isActive ?? current.isActive,
    });

    return { product, replacedImageUrl };
  }

  async updateStock(id: number, stock: number): Promise<Product> {
    const current = await this.repo.findProductById(id);
    if (!current) {
      throw AppError.notFound('Producto no encontrado.');
    }
    if (!Number.isInteger(stock) || stock < 0) {
      throw new AppError('El stock debe ser un número entero mayor o igual a 0.', 400, 'INVALID_STOCK');
    }
    return this.repo.updateStock(id, stock);
  }

  async deleteProduct(
    id: number
  ): Promise<{ deleted: boolean; deactivated: boolean; removedImageUrl: string | null }> {
    const current = await this.repo.findProductById(id);
    if (!current) {
      throw AppError.notFound('Producto no encontrado.');
    }
    const referenced = await this.repo.isProductReferencedInOrders(id);
    if (referenced) {
      await this.repo.updateProduct(id, { isActive: false });
      return { deleted: false, deactivated: true, removedImageUrl: null };
    }
    await this.repo.deleteProduct(id);
    return { deleted: true, deactivated: false, removedImageUrl: current.imageUrl };
  }
}
