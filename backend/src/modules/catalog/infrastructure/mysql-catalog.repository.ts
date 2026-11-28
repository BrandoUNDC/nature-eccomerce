import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getPool } from '../../../database/pool';
import { Category, computeStockStatus, Product } from '../domain/entities/catalog';
import {
  CatalogRepository,
  ProductListFilters,
  SaveCategoryData,
  SaveProductData,
} from '../domain/repositories/catalog.repository';

interface CategoryRow extends RowDataPacket {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  is_active: number;
  product_count?: number;
  created_at: Date;
}

interface ProductRow extends RowDataPacket {
  id: number;
  category_id: number;
  category_name?: string;
  name: string;
  slug: string;
  presentation: string;
  short_note: string | null;
  description: string | null;
  benefits: string | null;
  price: number;
  stock: number;
  image_url: string | null;
  is_featured: number;
  is_active: number;
  created_at: Date;
  updated_at: Date;
}

function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    isActive: Boolean(row.is_active),
    productCount: row.product_count !== undefined ? Number(row.product_count) : undefined,
    createdAt: row.created_at,
  };
}

function mapProduct(row: ProductRow): Product {
  const stock = Number(row.stock);
  return {
    id: row.id,
    categoryId: row.category_id,
    categoryName: row.category_name,
    name: row.name,
    slug: row.slug,
    presentation: row.presentation,
    shortNote: row.short_note,
    description: row.description,
    benefits: row.benefits,
    price: Number(row.price),
    stock,
    stockStatus: computeStockStatus(stock),
    imageUrl: row.image_url,
    isFeatured: Boolean(row.is_featured),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class MysqlCatalogRepository implements CatalogRepository {
  async listCategories(onlyActive: boolean): Promise<Category[]> {
    const sql = onlyActive
      ? `SELECT c.*,
          (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS product_count
         FROM categories c
         WHERE c.is_active = 1
         ORDER BY c.name ASC`
      : `SELECT c.*,
          (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
         FROM categories c
         ORDER BY c.name ASC`;

    const [rows] = await getPool().query<CategoryRow[]>(sql);
    return rows.map(mapCategory);
  }

  async findCategoryById(id: number): Promise<Category | null> {
    const [rows] = await getPool().query<CategoryRow[]>(
      'SELECT * FROM categories WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] ? mapCategory(rows[0]) : null;
  }

  async findCategoryBySlug(slug: string): Promise<Category | null> {
    const [rows] = await getPool().query<CategoryRow[]>(
      'SELECT * FROM categories WHERE slug = ? LIMIT 1',
      [slug]
    );
    return rows[0] ? mapCategory(rows[0]) : null;
  }

  async createCategory(data: SaveCategoryData): Promise<Category> {
    const [res] = await getPool().query<ResultSetHeader>(
      'INSERT INTO categories (name, slug, description, is_active) VALUES (?, ?, ?, ?)',
      [data.name, data.slug, data.description, data.isActive ? 1 : 0]
    );
    const created = await this.findCategoryById(res.insertId);
    return created!;
  }

  async updateCategory(id: number, data: Partial<SaveCategoryData>): Promise<Category> {
    const current = await this.findCategoryById(id);
    if (!current) throw new Error('Category not found');

    await getPool().query(
      'UPDATE categories SET name = ?, slug = ?, description = ?, is_active = ? WHERE id = ?',
      [
        data.name ?? current.name,
        data.slug ?? current.slug,
        data.description !== undefined ? data.description : current.description,
        (data.isActive ?? current.isActive) ? 1 : 0,
        id,
      ]
    );
    const updated = await this.findCategoryById(id);
    return updated!;
  }

  async countProductsInCategory(categoryId: number): Promise<number> {
    const [rows] = await getPool().query<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM products WHERE category_id = ?',
      [categoryId]
    );
    return Number(rows[0]?.total ?? 0);
  }

  async deleteCategory(id: number): Promise<void> {
    await getPool().query('DELETE FROM categories WHERE id = ?', [id]);
  }

  async listProducts(filters: ProductListFilters): Promise<Product[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.onlyActive) {
      conditions.push('p.is_active = 1');
      conditions.push('c.is_active = 1');
    }

    if (filters.categoryId) {
      conditions.push('p.category_id = ?');
      params.push(filters.categoryId);
    }

    if (filters.search && filters.search.trim().length > 0) {
      const term = `%${filters.search.trim()}%`;
      conditions.push(
        '(p.name LIKE ? OR p.short_note LIKE ? OR p.benefits LIKE ? OR p.description LIKE ?)'
      );
      params.push(term, term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT p.*, c.name AS category_name
      FROM products p
      INNER JOIN categories c ON c.id = p.category_id
      ${whereClause}
      ORDER BY (p.stock > 0) DESC, p.is_featured DESC, p.id DESC
    `;

    const [rows] = await getPool().query<ProductRow[]>(sql, params);
    return rows.map(mapProduct);
  }

  async findProductById(id: number): Promise<Product | null> {
    const [rows] = await getPool().query<ProductRow[]>(
      `SELECT p.*, c.name AS category_name
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE p.id = ? LIMIT 1`,
      [id]
    );
    return rows[0] ? mapProduct(rows[0]) : null;
  }

  async findProductBySlug(slug: string): Promise<Product | null> {
    const [rows] = await getPool().query<ProductRow[]>(
      `SELECT p.*, c.name AS category_name
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE p.slug = ? LIMIT 1`,
      [slug]
    );
    return rows[0] ? mapProduct(rows[0]) : null;
  }

  async createProduct(data: SaveProductData): Promise<Product> {
    const [res] = await getPool().query<ResultSetHeader>(
      `INSERT INTO products
        (category_id, name, slug, presentation, short_note, description, benefits, price, stock, image_url, is_featured, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.categoryId,
        data.name,
        data.slug,
        data.presentation,
        data.shortNote,
        data.description,
        data.benefits,
        data.price,
        data.stock,
        data.imageUrl,
        data.isFeatured ? 1 : 0,
        data.isActive ? 1 : 0,
      ]
    );
    const created = await this.findProductById(res.insertId);
    return created!;
  }

  async updateProduct(id: number, data: Partial<SaveProductData>): Promise<Product> {
    const current = await this.findProductById(id);
    if (!current) throw new Error('Product not found');

    await getPool().query(
      `UPDATE products SET
        category_id = ?,
        name = ?,
        slug = ?,
        presentation = ?,
        short_note = ?,
        description = ?,
        benefits = ?,
        price = ?,
        stock = ?,
        image_url = ?,
        is_featured = ?,
        is_active = ?
       WHERE id = ?`,
      [
        data.categoryId ?? current.categoryId,
        data.name ?? current.name,
        data.slug ?? current.slug,
        data.presentation ?? current.presentation,
        data.shortNote !== undefined ? data.shortNote : current.shortNote,
        data.description !== undefined ? data.description : current.description,
        data.benefits !== undefined ? data.benefits : current.benefits,
        data.price ?? current.price,
        data.stock ?? current.stock,
        data.imageUrl !== undefined ? data.imageUrl : current.imageUrl,
        (data.isFeatured ?? current.isFeatured) ? 1 : 0,
        (data.isActive ?? current.isActive) ? 1 : 0,
        id,
      ]
    );
    const updated = await this.findProductById(id);
    return updated!;
  }

  async updateStock(id: number, stock: number): Promise<Product> {
    await getPool().query('UPDATE products SET stock = ? WHERE id = ?', [stock, id]);
    const updated = await this.findProductById(id);
    return updated!;
  }

  async isProductReferencedInOrders(id: number): Promise<boolean> {
    const [rows] = await getPool().query<RowDataPacket[]>(
      'SELECT 1 FROM order_items WHERE product_id = ? LIMIT 1',
      [id]
    );
    return rows.length > 0;
  }

  async deleteProduct(id: number): Promise<void> {
    await getPool().query('DELETE FROM products WHERE id = ?', [id]);
  }
}
