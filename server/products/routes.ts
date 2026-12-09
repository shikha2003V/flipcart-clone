import { Router } from 'express';
import { db, slugify, withTransaction } from '../db/database.ts';
import {
  isSafeMediaUrl,
  requireAdmin,
  requireAuth,
  saveUploadedImageBase64,
} from '../core/security.ts';

export const productsRouter = Router();
export const adminProductsRouter = Router();

interface ProductRow {
  id: number;
  category_id: number;
  category_name: string;
  category_slug: string;
  name: string;
  slug: string;
  brand: string;
  description: string;
  original_price: number;
  selling_price: number;
  discount_percent: number;
  stock: number;
  rating: number;
  review_count: number;
  is_featured: number;
  is_bestseller: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

function attachImages(products: ProductRow[]) {
  if (products.length === 0) return [];
  const ids = products.map((p) => p.id);
  const placeholders = ids.map(() => '?').join(',');
  const images = db
    .prepare(
      `SELECT id, product_id, image_url, is_primary, sort_order
       FROM product_images
       WHERE product_id IN (${placeholders})
       ORDER BY is_primary DESC, sort_order ASC, id ASC`
    )
    .all(...ids) as Array<{
    id: number;
    product_id: number;
    image_url: string;
    is_primary: number;
    sort_order: number;
  }>;

  const map = new Map<number, typeof images>();
  for (const img of images) {
    const list = map.get(img.product_id) ?? [];
    list.push(img);
    map.set(img.product_id, list);
  }

  return products.map((p) => {
    const imgs = map.get(p.id) ?? [];
    return {
      ...p,
      is_featured: Boolean(p.is_featured),
      is_bestseller: Boolean(p.is_bestseller),
      is_active: Boolean(p.is_active),
      primary_image: imgs[0]?.image_url ?? '',
      images: imgs,
    };
  });
}

// Public Category Listing
productsRouter.get('/categories', (_req, res) => {
  const categories = db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.description, c.created_at,
              COUNT(CASE WHEN p.is_active = 1 THEN 1 END) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id
       ORDER BY c.name ASC`
    )
    .all();
  res.json({ categories });
});

// Public Product Listing with Search, Filtering & Sorting
productsRouter.get('/products', (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const category = String(req.query.category ?? '').trim();
  const minPrice = Number(req.query.minPrice);
  const maxPrice = Number(req.query.maxPrice);
  const minRating = Number(req.query.minRating);
  const minDiscount = Number(req.query.minDiscount);
  const inStock = req.query.inStock === 'true';
  const featured = req.query.featured === 'true';
  const bestseller = req.query.bestseller === 'true';
  const sort = String(req.query.sort ?? 'newest');

  const conditions: string[] = ['p.is_active = 1'];
  const params: Array<string | number> = [];

  if (q) {
    conditions.push('(p.name LIKE ? OR p.brand LIKE ? OR p.description LIKE ? OR c.name LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (category) {
    if (/^\d+$/.test(category)) {
      conditions.push('p.category_id = ?');
      params.push(Number(category));
    } else {
      conditions.push('c.slug = ?');
      params.push(category);
    }
  }
  if (!Number.isNaN(minPrice) && minPrice > 0) {
    conditions.push('p.selling_price >= ?');
    params.push(minPrice);
  }
  if (!Number.isNaN(maxPrice) && maxPrice > 0) {
    conditions.push('p.selling_price <= ?');
    params.push(maxPrice);
  }
  if (!Number.isNaN(minRating) && minRating > 0) {
    conditions.push('p.rating >= ?');
    params.push(minRating);
  }
  if (!Number.isNaN(minDiscount) && minDiscount > 0) {
    conditions.push('p.discount_percent >= ?');
    params.push(minDiscount);
  }
  if (inStock) {
    conditions.push('p.stock > 0');
  }
  if (featured) {
    conditions.push('p.is_featured = 1');
  }
  if (bestseller) {
    conditions.push('p.is_bestseller = 1');
  }

  let orderBy = 'p.created_at DESC, p.id DESC';
  switch (sort) {
    case 'price_asc':
      orderBy = 'p.selling_price ASC, p.id DESC';
      break;
    case 'price_desc':
      orderBy = 'p.selling_price DESC, p.id DESC';
      break;
    case 'discount_desc':
      orderBy = 'p.discount_percent DESC, p.id DESC';
      break;
    case 'rating_desc':
      orderBy = 'p.rating DESC, p.review_count DESC, p.id DESC';
      break;
    default:
      orderBy = 'p.created_at DESC, p.id DESC';
  }

  const sql = `
    SELECT p.*, c.name AS category_name, c.slug AS category_slug
    FROM products p
    JOIN categories c ON c.id = p.category_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${orderBy}
  `;

  const rows = db.prepare(sql).all(...params) as unknown as ProductRow[];
  res.json({ products: attachImages(rows) });
});

// Public Single Product Detail
productsRouter.get('/products/:id', (req, res) => {
  const param = String(req.params.id ?? '').trim();
  const row = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = 1 AND (${/^\d+$/.test(param) ? 'p.id = ?' : 'p.slug = ?'})`
    )
    .get(/^\d+$/.test(param) ? Number(param) : param) as unknown as ProductRow | undefined;

  if (!row) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const [product] = attachImages([row]);
  res.json({ product });
});

// Admin Guarded Routes
adminProductsRouter.use(requireAuth, requireAdmin);

adminProductsRouter.post('/upload', (req, res) => {
  try {
    const dataUrl = String(req.body?.dataUrl ?? '');
    if (!dataUrl) {
      res.status(400).json({ error: 'Image data is required.' });
      return;
    }
    const url = saveUploadedImageBase64(dataUrl);
    res.status(201).json({ url });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to upload image.';
    res.status(400).json({ error: message });
  }
});

adminProductsRouter.get('/categories', (_req, res) => {
  const categories = db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.description, c.created_at,
              COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id
       ORDER BY c.name ASC`
    )
    .all();
  res.json({ categories });
});

adminProductsRouter.post('/categories', (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    if (!name || name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Category name must be between 2 and 80 characters.' });
      return;
    }

    const baseSlug = slugify(name);
    let slug = baseSlug;
    let suffix = 1;
    while (db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug)) {
      suffix += 1;
      slug = `${baseSlug}-${suffix}`;
    }

    const existingName = db.prepare('SELECT id FROM categories WHERE name = ?').get(name);
    if (existingName) {
      res.status(409).json({ error: 'A category with this name already exists.' });
      return;
    }

    const insert = db
      .prepare('INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)')
      .run(name, slug, description);

    const category = db
      .prepare('SELECT * FROM categories WHERE id = ?')
      .get(Number(insert.lastInsertRowid));
    res.status(201).json({ category });
  } catch (err) {
    console.error('Create category error:', err);
    res.status(500).json({ error: 'Unable to create category.' });
  }
});

adminProductsRouter.put('/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid category ID.' });
    return;
  }
  const name = String(req.body?.name ?? '').trim();
  const description = String(req.body?.description ?? '').trim();
  if (!name || name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Category name must be between 2 and 80 characters.' });
    return;
  }

  const conflict = db
    .prepare('SELECT id FROM categories WHERE name = ? AND id != ?')
    .get(name, id);
  if (conflict) {
    res.status(409).json({ error: 'Another category already uses this name.' });
    return;
  }

  const info = db
    .prepare('UPDATE categories SET name = ?, description = ? WHERE id = ?')
    .run(name, description, id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  res.json({ category });
});

adminProductsRouter.delete('/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid category ID.' });
    return;
  }
  const linked = db
    .prepare('SELECT COUNT(*) AS cnt FROM products WHERE category_id = ?')
    .get(id) as { cnt: number };
  if (linked.cnt > 0) {
    res.status(409).json({
      error: 'Cannot delete a category that still has products. Reassign or delete those products first.',
    });
    return;
  }
  const info = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  res.json({ ok: true });
});

adminProductsRouter.get('/products', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ORDER BY p.created_at DESC, p.id DESC`
    )
    .all() as unknown as ProductRow[];
  res.json({ products: attachImages(rows) });
});

function validateProductBody(body: Record<string, unknown>) {
  const name = String(body.name ?? '').trim();
  const brand = String(body.brand ?? '').trim();
  const description = String(body.description ?? '').trim();
  const categoryId = Number(body.categoryId);
  const originalPrice = Number(body.originalPrice);
  const sellingPrice = Number(body.sellingPrice);
  const stock = Number(body.stock);
  const rating = body.rating === undefined || body.rating === '' ? 4.5 : Number(body.rating);
  const reviewCount =
    body.reviewCount === undefined || body.reviewCount === '' ? 0 : Number(body.reviewCount);
  const isFeatured = Boolean(body.isFeatured);
  const isBestseller = Boolean(body.isBestseller);
  const isActive = body.isActive === undefined ? true : Boolean(body.isActive);
  const rawImages = Array.isArray(body.images) ? body.images : [];

  if (!name || name.length < 2 || name.length > 180) {
    throw new Error('Product name must be between 2 and 180 characters.');
  }
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    throw new Error('Please choose a valid product category.');
  }
  const catExists = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!catExists) {
    throw new Error('Selected category does not exist.');
  }
  if (!Number.isFinite(originalPrice) || originalPrice <= 0) {
    throw new Error('Original price must be greater than 0.');
  }
  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0 || sellingPrice > originalPrice) {
    throw new Error('Selling price must be greater than 0 and not exceed original price.');
  }
  if (!Number.isInteger(stock) || stock < 0) {
    throw new Error('Available stock must be a whole number (0 or greater).');
  }
  if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
    throw new Error('Rating must be between 0 and 5.');
  }
  if (!Number.isInteger(reviewCount) || reviewCount < 0) {
    throw new Error('Review count must be 0 or greater.');
  }

  const images: Array<{ url: string; isPrimary: boolean }> = [];
  for (const item of rawImages) {
    const url = typeof item === 'string' ? item.trim() : String((item as { url?: string })?.url ?? '').trim();
    if (!url) continue;
    if (!isSafeMediaUrl(url)) {
      throw new Error('One or more product image URLs are invalid or unsafe.');
    }
    const isPrimary =
      typeof item === 'object' && item !== null && Boolean((item as { isPrimary?: boolean }).isPrimary);
    images.push({ url, isPrimary });
  }
  if (images.length > 0 && !images.some((i) => i.isPrimary)) {
    images[0].isPrimary = true;
  }

  const discountPercent = Math.round(((originalPrice - sellingPrice) / originalPrice) * 100);

  return {
    name,
    brand,
    description,
    categoryId,
    originalPrice: Math.round(originalPrice * 100) / 100,
    sellingPrice: Math.round(sellingPrice * 100) / 100,
    discountPercent,
    stock,
    rating: Math.round(rating * 10) / 10,
    reviewCount,
    isFeatured: isFeatured ? 1 : 0,
    isBestseller: isBestseller ? 1 : 0,
    isActive: isActive ? 1 : 0,
    images,
  };
}

adminProductsRouter.post('/products', (req, res) => {
  try {
    const data = validateProductBody((req.body ?? {}) as Record<string, unknown>);
    const baseSlug = slugify(data.name);
    let slug = baseSlug;
    let suffix = 1;
    while (db.prepare('SELECT id FROM products WHERE slug = ?').get(slug)) {
      suffix += 1;
      slug = `${baseSlug}-${suffix}`;
    }

    const productId = withTransaction(() => {
      const insert = db
        .prepare(
          `INSERT INTO products (
            category_id, name, slug, brand, description, original_price, selling_price,
            discount_percent, stock, rating, review_count, is_featured, is_bestseller, is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          data.categoryId,
          data.name,
          slug,
          data.brand,
          data.description,
          data.originalPrice,
          data.sellingPrice,
          data.discountPercent,
          data.stock,
          data.rating,
          data.reviewCount,
          data.isFeatured,
          data.isBestseller,
          data.isActive
        );
      const id = Number(insert.lastInsertRowid);
      const insertImg = db.prepare(
        'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)'
      );
      data.images.forEach((img, idx) => {
        insertImg.run(id, img.url, img.isPrimary ? 1 : 0, idx);
      });
      return id;
    });

    const row = db
      .prepare(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE p.id = ?`
      )
      .get(productId) as unknown as ProductRow;
    const [product] = attachImages([row]);
    res.status(201).json({ product });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to create product.';
    res.status(400).json({ error: message });
  }
});

adminProductsRouter.put('/products/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const data = validateProductBody((req.body ?? {}) as Record<string, unknown>);
    withTransaction(() => {
      db.prepare(
        `UPDATE products SET
          category_id = ?, name = ?, brand = ?, description = ?,
          original_price = ?, selling_price = ?, discount_percent = ?,
          stock = ?, rating = ?, review_count = ?,
          is_featured = ?, is_bestseller = ?, is_active = ?,
          updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        data.categoryId,
        data.name,
        data.brand,
        data.description,
        data.originalPrice,
        data.sellingPrice,
        data.discountPercent,
        data.stock,
        data.rating,
        data.reviewCount,
        data.isFeatured,
        data.isBestseller,
        data.isActive,
        id
      );

      if (Array.isArray(req.body?.images)) {
        db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id);
        const insertImg = db.prepare(
          'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)'
        );
        data.images.forEach((img, idx) => {
          insertImg.run(id, img.url, img.isPrimary ? 1 : 0, idx);
        });
      }
    });

    const row = db
      .prepare(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE p.id = ?`
      )
      .get(id) as unknown as ProductRow;
    const [product] = attachImages([row]);
    res.json({ product });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to update product.';
    res.status(400).json({ error: message });
  }
});

adminProductsRouter.delete('/products/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    const orderRefs = db
      .prepare('SELECT COUNT(*) AS cnt FROM order_items WHERE product_id = ?')
      .get(id) as { cnt: number };

    if (orderRefs.cnt > 0) {
      // Preserve order history integrity: deactivate instead of breaking foreign keys
      const info = db
        .prepare("UPDATE products SET is_active = 0, updated_at = datetime('now') WHERE id = ?")
        .run(id);
      if (info.changes === 0) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({
        ok: true,
        archived: true,
        message: 'Product has historical orders and was archived from the storefront.',
      });
      return;
    }

    const info = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ ok: true, archived: false });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({ error: 'Unable to delete product.' });
  }
});
