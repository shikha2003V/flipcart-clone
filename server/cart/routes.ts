import { Router } from 'express';
import { db } from '../db/database.ts';
import { type AuthedRequest, requireAuth } from '../core/security.ts';

export const cartRouter = Router();
export const wishlistRouter = Router();

function ensureCartId(userId: number): number {
  const existing = db.prepare('SELECT id FROM carts WHERE user_id = ?').get(userId) as
    | { id: number }
    | undefined;
  if (existing) return existing.id;
  const insert = db.prepare('INSERT INTO carts (user_id) VALUES (?)').run(userId);
  return Number(insert.lastInsertRowid);
}

export function buildCartPayload(userId: number) {
  const cartId = ensureCartId(userId);
  const rows = db
    .prepare(
      `SELECT ci.id AS item_id, ci.product_id, ci.quantity,
              p.name, p.brand, p.slug, p.original_price, p.selling_price, p.discount_percent,
              p.stock, p.is_active, c.name AS category_name,
              COALESCE((SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC, pi.id ASC LIMIT 1), '') AS primary_image
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE ci.cart_id = ?
       ORDER BY ci.id DESC`
    )
    .all(cartId) as Array<{
    item_id: number;
    product_id: number;
    quantity: number;
    name: string;
    brand: string;
    slug: string;
    original_price: number;
    selling_price: number;
    discount_percent: number;
    stock: number;
    is_active: number;
    category_name: string;
    primary_image: string;
  }>;

  let subtotalMrp = 0;
  let totalSelling = 0;
  let itemCount = 0;

  const items = rows.map((row) => {
    const validStock = row.is_active === 1 ? row.stock : 0;
    const effectiveQty = Math.min(row.quantity, Math.max(validStock, 0));
    const lineMrp = Math.round(row.original_price * row.quantity * 100) / 100;
    const lineTotal = Math.round(row.selling_price * row.quantity * 100) / 100;
    subtotalMrp += lineMrp;
    totalSelling += lineTotal;
    itemCount += row.quantity;
    return {
      ...row,
      is_active: row.is_active === 1,
      stock_issue: row.is_active !== 1 || row.quantity > row.stock || row.stock === 0,
      effective_max_qty: effectiveQty,
      line_mrp: lineMrp,
      line_total: lineTotal,
    };
  });

  subtotalMrp = Math.round(subtotalMrp * 100) / 100;
  totalSelling = Math.round(totalSelling * 100) / 100;
  const totalDiscount = Math.max(0, Math.round((subtotalMrp - totalSelling) * 100) / 100);
  const deliveryFee = items.length === 0 ? 0 : totalSelling >= 499 ? 0 : 40;
  const totalPayable = Math.round((totalSelling + deliveryFee) * 100) / 100;

  return {
    cartId,
    items,
    summary: {
      itemCount,
      subtotalMrp,
      totalSelling,
      totalDiscount,
      deliveryFee,
      freeDeliveryThreshold: 499,
      totalPayable,
    },
  };
}

cartRouter.use(requireAuth);

cartRouter.get('/', (req: AuthedRequest, res) => {
  res.json(buildCartPayload(req.user!.id));
});

cartRouter.post('/items', (req: AuthedRequest, res) => {
  try {
    const productId = Number(req.body?.productId);
    const quantity = req.body?.quantity === undefined ? 1 : Number(req.body.quantity);

    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
      res.status(400).json({ error: 'Quantity must be between 1 and 50.' });
      return;
    }

    const product = db
      .prepare('SELECT id, name, stock, is_active FROM products WHERE id = ?')
      .get(productId) as
      | { id: number; name: string; stock: number; is_active: number }
      | undefined;

    if (!product || product.is_active !== 1) {
      res.status(404).json({ error: 'Product is currently unavailable.' });
      return;
    }
    if (product.stock <= 0) {
      res.status(409).json({ error: 'This product is out of stock.' });
      return;
    }

    const cartId = ensureCartId(req.user!.id);
    const existingItem = db
      .prepare('SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ?')
      .get(cartId, productId) as { id: number; quantity: number } | undefined;

    const desiredQty = (existingItem?.quantity ?? 0) + quantity;
    if (desiredQty > product.stock) {
      res.status(409).json({
        error: `Only ${product.stock} unit(s) of ${product.name} available in stock.`,
      });
      return;
    }

    if (existingItem) {
      db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(desiredQty, existingItem.id);
    } else {
      db.prepare('INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)').run(
        cartId,
        productId,
        desiredQty
      );
    }
    db.prepare("UPDATE carts SET updated_at = datetime('now') WHERE id = ?").run(cartId);

    res.status(201).json(buildCartPayload(req.user!.id));
  } catch (err) {
    console.error('Add to cart error:', err);
    res.status(500).json({ error: 'Unable to add item to cart.' });
  }
});

cartRouter.patch('/items/:itemId', (req: AuthedRequest, res) => {
  try {
    const itemId = Number(req.params.itemId);
    const quantity = Number(req.body?.quantity);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      res.status(400).json({ error: 'Invalid cart item ID.' });
      return;
    }
    if (!Number.isInteger(quantity)) {
      res.status(400).json({ error: 'Invalid quantity.' });
      return;
    }

    const cartId = ensureCartId(req.user!.id);
    const item = db
      .prepare(
        `SELECT ci.id, ci.product_id, p.name, p.stock, p.is_active
         FROM cart_items ci
         JOIN products p ON p.id = ci.product_id
         WHERE ci.id = ? AND ci.cart_id = ?`
      )
      .get(itemId, cartId) as
      | { id: number; product_id: number; name: string; stock: number; is_active: number }
      | undefined;

    if (!item) {
      res.status(404).json({ error: 'Cart item not found.' });
      return;
    }

    if (quantity <= 0) {
      db.prepare('DELETE FROM cart_items WHERE id = ?').run(itemId);
      res.json(buildCartPayload(req.user!.id));
      return;
    }

    if (item.is_active !== 1 || item.stock <= 0) {
      res.status(409).json({ error: `${item.name} is out of stock.` });
      return;
    }
    if (quantity > item.stock) {
      res.status(409).json({
        error: `Only ${item.stock} unit(s) of ${item.name} available in stock.`,
      });
      return;
    }

    db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(quantity, itemId);
    db.prepare("UPDATE carts SET updated_at = datetime('now') WHERE id = ?").run(cartId);
    res.json(buildCartPayload(req.user!.id));
  } catch (err) {
    console.error('Update cart item error:', err);
    res.status(500).json({ error: 'Unable to update cart item.' });
  }
});

cartRouter.delete('/items/:itemId', (req: AuthedRequest, res) => {
  const itemId = Number(req.params.itemId);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    res.status(400).json({ error: 'Invalid cart item ID.' });
    return;
  }
  const cartId = ensureCartId(req.user!.id);
  const info = db
    .prepare('DELETE FROM cart_items WHERE id = ? AND cart_id = ?')
    .run(itemId, cartId);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Cart item not found.' });
    return;
  }
  res.json(buildCartPayload(req.user!.id));
});

cartRouter.delete('/', (req: AuthedRequest, res) => {
  const cartId = ensureCartId(req.user!.id);
  db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cartId);
  res.json(buildCartPayload(req.user!.id));
});

// Wishlist Routes
wishlistRouter.use(requireAuth);

wishlistRouter.get('/', (req: AuthedRequest, res) => {
  const items = db
    .prepare(
      `SELECT w.id AS wishlist_id, w.created_at AS saved_at,
              p.id, p.category_id, p.name, p.slug, p.brand, p.description,
              p.original_price, p.selling_price, p.discount_percent, p.stock, p.rating, p.review_count,
              c.name AS category_name, c.slug AS category_slug,
              COALESCE((SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC, pi.id ASC LIMIT 1), '') AS primary_image
       FROM wishlist w
       JOIN products p ON p.id = w.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE w.user_id = ? AND p.is_active = 1
       ORDER BY w.id DESC`
    )
    .all(req.user!.id);
  res.json({ items });
});

wishlistRouter.post('/:productId', (req: AuthedRequest, res) => {
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId) || productId <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  const product = db
    .prepare('SELECT id FROM products WHERE id = ? AND is_active = 1')
    .get(productId);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)').run(
    req.user!.id,
    productId
  );
  res.status(201).json({ ok: true });
});

wishlistRouter.delete('/:productId', (req: AuthedRequest, res) => {
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId) || productId <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  db.prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?').run(
    req.user!.id,
    productId
  );
  res.json({ ok: true });
});
