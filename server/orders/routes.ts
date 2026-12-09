import crypto from 'node:crypto';
import { Router } from 'express';
import { db, withTransaction } from '../db/database.ts';
import { type AuthedRequest, requireAdmin, requireAuth } from '../core/security.ts';

export const ordersRouter = Router();
export const adminOrdersRouter = Router();

const VALID_STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const;

function generateOrderNumber(): string {
  const now = new Date();
  const datePart = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(
    now.getUTCDate()
  ).padStart(2, '0')}`;
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `FK-${datePart}-${randomPart}`;
}

function attachOrderItems(
  orders: Array<{
    id: number;
    order_number: string;
    user_id: number;
    address_snapshot_json: string;
    payment_method: string;
    status: string;
    subtotal_mrp: number;
    total_discount: number;
    delivery_fee: number;
    total_payable: number;
    created_at: string;
    updated_at: string;
    customer_email?: string;
    customer_name?: string;
  }>
) {
  if (orders.length === 0) return [];
  const ids = orders.map((o) => o.id);
  const placeholders = ids.map(() => '?').join(',');
  const items = db
    .prepare(
      `SELECT id, order_id, product_id, product_name_snapshot, product_image_snapshot,
              unit_original_price, unit_selling_price, quantity, line_total
       FROM order_items
       WHERE order_id IN (${placeholders})
       ORDER BY id ASC`
    )
    .all(...ids) as Array<{
    id: number;
    order_id: number;
    product_id: number;
    product_name_snapshot: string;
    product_image_snapshot: string;
    unit_original_price: number;
    unit_selling_price: number;
    quantity: number;
    line_total: number;
  }>;

  const map = new Map<number, typeof items>();
  for (const item of items) {
    const list = map.get(item.order_id) ?? [];
    list.push(item);
    map.set(item.order_id, list);
  }

  return orders.map((o) => {
    let address = {};
    try {
      address = JSON.parse(o.address_snapshot_json);
    } catch {
      address = {};
    }
    return {
      ...o,
      address,
      items: map.get(o.id) ?? [],
    };
  });
}

// Customer Order Routes
ordersRouter.use(requireAuth);

ordersRouter.get('/', (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, order_number, user_id, address_snapshot_json, payment_method, status,
              subtotal_mrp, total_discount, delivery_fee, total_payable, created_at, updated_at
       FROM orders
       WHERE user_id = ?
       ORDER BY id DESC`
    )
    .all(req.user!.id) as Array<{
    id: number;
    order_number: string;
    user_id: number;
    address_snapshot_json: string;
    payment_method: string;
    status: string;
    subtotal_mrp: number;
    total_discount: number;
    delivery_fee: number;
    total_payable: number;
    created_at: string;
    updated_at: string;
  }>;
  res.json({ orders: attachOrderItems(rows) });
});

ordersRouter.get('/:orderNumber', (req: AuthedRequest, res) => {
  const orderNumber = String(req.params.orderNumber ?? '').trim();
  const row = db
    .prepare(
      `SELECT id, order_number, user_id, address_snapshot_json, payment_method, status,
              subtotal_mrp, total_discount, delivery_fee, total_payable, created_at, updated_at
       FROM orders
       WHERE order_number = ? AND (user_id = ? OR ? = 'admin')`
    )
    .get(orderNumber, req.user!.id, req.user!.role) as
    | {
        id: number;
        order_number: string;
        user_id: number;
        address_snapshot_json: string;
        payment_method: string;
        status: string;
        subtotal_mrp: number;
        total_discount: number;
        delivery_fee: number;
        total_payable: number;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const [order] = attachOrderItems([row]);
  res.json({ order });
});

ordersRouter.post('/', (req: AuthedRequest, res) => {
  try {
    const paymentMethod = String(req.body?.paymentMethod ?? 'COD').trim().toUpperCase();
    if (paymentMethod !== 'COD') {
      res.status(400).json({ error: 'Only Cash on Delivery (COD) is currently supported.' });
      return;
    }

    const addressId = req.body?.addressId ? Number(req.body.addressId) : null;
    const inlineAddress = req.body?.address as Record<string, unknown> | undefined;
    const saveAddress = Boolean(req.body?.saveAddress);

    let addressSnapshot: {
      recipient_name: string;
      phone: string;
      address_line1: string;
      address_line2: string;
      city: string;
      state: string;
      postal_code: string;
      address_type: string;
    };

    if (addressId && Number.isInteger(addressId)) {
      const addrRow = db
        .prepare(
          `SELECT recipient_name, phone, address_line1, address_line2, city, state, postal_code, address_type
           FROM addresses WHERE id = ? AND user_id = ?`
        )
        .get(addressId, req.user!.id) as typeof addressSnapshot | undefined;
      if (!addrRow) {
        res.status(404).json({ error: 'Selected delivery address not found.' });
        return;
      }
      addressSnapshot = addrRow;
    } else if (inlineAddress) {
      const recipientName = String(inlineAddress.recipientName ?? '').trim();
      const phone = String(inlineAddress.phone ?? '').trim();
      const addressLine1 = String(inlineAddress.addressLine1 ?? '').trim();
      const addressLine2 = String(inlineAddress.addressLine2 ?? '').trim();
      const city = String(inlineAddress.city ?? '').trim();
      const state = String(inlineAddress.state ?? '').trim();
      const postalCode = String(inlineAddress.postalCode ?? '').trim();
      const addressType = String(inlineAddress.addressType ?? 'Home').trim();

      if (!recipientName || !phone || !addressLine1 || !city || !state || !postalCode) {
        res.status(400).json({ error: 'Please complete all required delivery address fields.' });
        return;
      }
      if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
        res.status(400).json({ error: 'Please enter a valid contact phone number.' });
        return;
      }
      if (!['Home', 'Work', 'Other'].includes(addressType)) {
        res.status(400).json({ error: 'Invalid address type.' });
        return;
      }

      addressSnapshot = {
        recipient_name: recipientName,
        phone,
        address_line1: addressLine1,
        address_line2: addressLine2,
        city,
        state,
        postal_code: postalCode,
        address_type: addressType,
      };
    } else {
      res.status(400).json({ error: 'Please select or enter a delivery address.' });
      return;
    }

    const orderId = withTransaction(() => {
      const cartRow = db
        .prepare('SELECT id FROM carts WHERE user_id = ?')
        .get(req.user!.id) as { id: number } | undefined;

      if (!cartRow) {
        throw new Error('CART_EMPTY');
      }

      const cartItems = db
        .prepare(
          `SELECT ci.id, ci.product_id, ci.quantity,
                  p.name, p.original_price, p.selling_price, p.stock, p.is_active,
                  COALESCE((SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC, pi.id ASC LIMIT 1), '') AS primary_image
           FROM cart_items ci
           JOIN products p ON p.id = ci.product_id
           WHERE ci.cart_id = ?`
        )
        .all(cartRow.id) as Array<{
        id: number;
        product_id: number;
        quantity: number;
        name: string;
        original_price: number;
        selling_price: number;
        stock: number;
        is_active: number;
        primary_image: string;
      }>;

      if (cartItems.length === 0) {
        throw new Error('CART_EMPTY');
      }

      let subtotalMrp = 0;
      let totalSelling = 0;

      const decrementStmt = db.prepare(
        "UPDATE products SET stock = stock - ?, updated_at = datetime('now') WHERE id = ? AND is_active = 1 AND stock >= ?"
      );

      for (const item of cartItems) {
        if (item.is_active !== 1 || item.stock < item.quantity) {
          throw new Error(`INSUFFICIENT_STOCK:${item.name}:${item.stock}`);
        }
        const updateRes = decrementStmt.run(item.quantity, item.product_id, item.quantity);
        if (updateRes.changes === 0) {
          throw new Error(`INSUFFICIENT_STOCK:${item.name}:${item.stock}`);
        }
        subtotalMrp += item.original_price * item.quantity;
        totalSelling += item.selling_price * item.quantity;
      }

      subtotalMrp = Math.round(subtotalMrp * 100) / 100;
      totalSelling = Math.round(totalSelling * 100) / 100;
      const totalDiscount = Math.max(0, Math.round((subtotalMrp - totalSelling) * 100) / 100);
      const deliveryFee = totalSelling >= 499 ? 0 : 40;
      const totalPayable = Math.round((totalSelling + deliveryFee) * 100) / 100;

      if (!addressId && saveAddress) {
        const countRow = db
          .prepare('SELECT COUNT(*) AS cnt FROM addresses WHERE user_id = ?')
          .get(req.user!.id) as { cnt: number };
        db.prepare(
          `INSERT INTO addresses (user_id, recipient_name, phone, address_line1, address_line2, city, state, postal_code, address_type, is_default)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          req.user!.id,
          addressSnapshot.recipient_name,
          addressSnapshot.phone,
          addressSnapshot.address_line1,
          addressSnapshot.address_line2,
          addressSnapshot.city,
          addressSnapshot.state,
          addressSnapshot.postal_code,
          addressSnapshot.address_type,
          countRow.cnt === 0 ? 1 : 0
        );
      }

      const orderNumber = generateOrderNumber();
      const insertOrder = db
        .prepare(
          `INSERT INTO orders (
            order_number, user_id, address_snapshot_json, payment_method, status,
            subtotal_mrp, total_discount, delivery_fee, total_payable
          ) VALUES (?, ?, ?, 'COD', 'Pending', ?, ?, ?, ?)`
        )
        .run(
          orderNumber,
          req.user!.id,
          JSON.stringify(addressSnapshot),
          subtotalMrp,
          totalDiscount,
          deliveryFee,
          totalPayable
        );

      const newOrderId = Number(insertOrder.lastInsertRowid);
      const insertOrderItem = db.prepare(
        `INSERT INTO order_items (
          order_id, product_id, product_name_snapshot, product_image_snapshot,
          unit_original_price, unit_selling_price, quantity, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const item of cartItems) {
        const lineTotal = Math.round(item.selling_price * item.quantity * 100) / 100;
        insertOrderItem.run(
          newOrderId,
          item.product_id,
          item.name,
          item.primary_image,
          item.original_price,
          item.selling_price,
          item.quantity,
          lineTotal
        );
      }

      db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cartRow.id);
      return newOrderId;
    });

    const orderRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as {
      id: number;
      order_number: string;
      user_id: number;
      address_snapshot_json: string;
      payment_method: string;
      status: string;
      subtotal_mrp: number;
      total_discount: number;
      delivery_fee: number;
      total_payable: number;
      created_at: string;
      updated_at: string;
    };
    const [order] = attachOrderItems([orderRow]);
    res.status(201).json({ order });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === 'CART_EMPTY') {
        res.status(400).json({ error: 'Your shopping cart is empty.' });
        return;
      }
      if (err.message.startsWith('INSUFFICIENT_STOCK:')) {
        const [, name, stock] = err.message.split(':');
        res.status(409).json({
          error: `Insufficient stock for ${name}. Only ${stock} unit(s) available.`,
        });
        return;
      }
    }
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Unable to place order right now.' });
  }
});

ordersRouter.post('/:id/cancel', (req: AuthedRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }

    withTransaction(() => {
      const order = db
        .prepare('SELECT id, user_id, status FROM orders WHERE id = ? AND user_id = ?')
        .get(id, req.user!.id) as { id: number; user_id: number; status: string } | undefined;

      if (!order) {
        throw new Error('NOT_FOUND');
      }
      if (!['Pending', 'Confirmed'].includes(order.status)) {
        throw new Error('CANNOT_CANCEL');
      }

      const items = db
        .prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?')
        .all(order.id) as Array<{ product_id: number; quantity: number }>;

      const restoreStmt = db.prepare(
        "UPDATE products SET stock = stock + ?, updated_at = datetime('now') WHERE id = ?"
      );
      for (const item of items) {
        restoreStmt.run(item.quantity, item.product_id);
      }

      db.prepare("UPDATE orders SET status = 'Cancelled', updated_at = datetime('now') WHERE id = ?").run(
        order.id
      );
    });

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as {
      id: number;
      order_number: string;
      user_id: number;
      address_snapshot_json: string;
      payment_method: string;
      status: string;
      subtotal_mrp: number;
      total_discount: number;
      delivery_fee: number;
      total_payable: number;
      created_at: string;
      updated_at: string;
    };
    const [order] = attachOrderItems([updated]);
    res.json({ order });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === 'NOT_FOUND') {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (err.message === 'CANNOT_CANCEL') {
        res.status(409).json({
          error: 'Only Pending or Confirmed orders can be cancelled.',
        });
        return;
      }
    }
    console.error('Cancel order error:', err);
    res.status(500).json({ error: 'Unable to cancel order.' });
  }
});

// Admin Analytics & Order Management Routes
adminOrdersRouter.use(requireAuth, requireAdmin);

adminOrdersRouter.get('/overview', (_req, res) => {
  const userStats = db
    .prepare(
      `SELECT COUNT(*) AS total_users,
              SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) AS total_customers
       FROM users`
    )
    .get() as { total_users: number; total_customers: number | null };

  const productStats = db
    .prepare(
      `SELECT COUNT(*) AS total_products,
              SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_products,
              SUM(CASE WHEN is_active = 1 AND stock = 0 THEN 1 ELSE 0 END) AS out_of_stock,
              SUM(CASE WHEN is_active = 1 AND stock > 0 AND stock <= 5 THEN 1 ELSE 0 END) AS low_stock
       FROM products`
    )
    .get() as {
    total_products: number;
    active_products: number | null;
    out_of_stock: number | null;
    low_stock: number | null;
  };

  const orderStats = db
    .prepare(
      `SELECT COUNT(*) AS total_orders,
              COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_payable ELSE 0 END), 0) AS total_sales,
              COALESCE(SUM(CASE WHEN status = 'Delivered' THEN total_payable ELSE 0 END), 0) AS delivered_sales
       FROM orders`
    )
    .get() as { total_orders: number; total_sales: number; delivered_sales: number };

  const statusBreakdown = db
    .prepare(
      `SELECT status, COUNT(*) AS count, COALESCE(SUM(total_payable), 0) AS amount
       FROM orders
       GROUP BY status`
    )
    .all();

  const categorySales = db
    .prepare(
      `SELECT c.name AS category_name,
              COALESCE(SUM(oi.quantity), 0) AS units_sold,
              COALESCE(SUM(oi.line_total), 0) AS revenue
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       LEFT JOIN order_items oi ON oi.product_id = p.id
       LEFT JOIN orders o ON o.id = oi.order_id AND o.status != 'Cancelled'
       WHERE o.id IS NOT NULL OR p.id IS NOT NULL
       GROUP BY c.id
       ORDER BY revenue DESC`
    )
    .all();

  const recentOrders = db
    .prepare(
      `SELECT o.id, o.order_number, o.status, o.total_payable, o.created_at,
              u.email AS customer_email, COALESCE(up.full_name, u.email) AS customer_name
       FROM orders o
       JOIN users u ON u.id = o.user_id
       LEFT JOIN user_profiles up ON up.user_id = u.id
       ORDER BY o.id DESC
       LIMIT 8`
    )
    .all();

  res.json({
    metrics: {
      totalUsers: userStats.total_users,
      totalCustomers: userStats.total_customers ?? 0,
      totalProducts: productStats.total_products,
      activeProducts: productStats.active_products ?? 0,
      outOfStock: productStats.out_of_stock ?? 0,
      lowStock: productStats.low_stock ?? 0,
      totalOrders: orderStats.total_orders,
      totalSales: Math.round(orderStats.total_sales * 100) / 100,
      deliveredSales: Math.round(orderStats.delivered_sales * 100) / 100,
    },
    statusBreakdown,
    categorySales,
    recentOrders,
  });
});

adminOrdersRouter.get('/orders', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT o.*, u.email AS customer_email, COALESCE(up.full_name, u.email) AS customer_name
       FROM orders o
       JOIN users u ON u.id = o.user_id
       LEFT JOIN user_profiles up ON up.user_id = u.id
       ORDER BY o.id DESC`
    )
    .all() as Array<{
    id: number;
    order_number: string;
    user_id: number;
    address_snapshot_json: string;
    payment_method: string;
    status: string;
    subtotal_mrp: number;
    total_discount: number;
    delivery_fee: number;
    total_payable: number;
    created_at: string;
    updated_at: string;
    customer_email: string;
    customer_name: string;
  }>;
  res.json({ orders: attachOrderItems(rows) });
});

adminOrdersRouter.patch('/orders/:id/status', (req, res) => {
  try {
    const id = Number(req.params.id);
    const nextStatus = String(req.body?.status ?? '').trim();
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    if (!VALID_STATUSES.includes(nextStatus as (typeof VALID_STATUSES)[number])) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    withTransaction(() => {
      const order = db
        .prepare('SELECT id, status FROM orders WHERE id = ?')
        .get(id) as { id: number; status: string } | undefined;

      if (!order) {
        throw new Error('NOT_FOUND');
      }

      if (order.status === nextStatus) return;

      const items = db
        .prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?')
        .all(id) as Array<{ product_id: number; quantity: number }>;

      if (order.status !== 'Cancelled' && nextStatus === 'Cancelled') {
        const restoreStmt = db.prepare(
          "UPDATE products SET stock = stock + ?, updated_at = datetime('now') WHERE id = ?"
        );
        for (const item of items) {
          restoreStmt.run(item.quantity, item.product_id);
        }
      } else if (order.status === 'Cancelled' && nextStatus !== 'Cancelled') {
        const deductStmt = db.prepare(
          "UPDATE products SET stock = stock - ?, updated_at = datetime('now') WHERE id = ? AND stock >= ?"
        );
        for (const item of items) {
          const result = deductStmt.run(item.quantity, item.product_id, item.quantity);
          if (result.changes === 0) {
            throw new Error('INSUFFICIENT_STOCK_TO_REOPEN');
          }
        }
      }

      db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
        nextStatus,
        id
      );
    });

    const row = db
      .prepare(
        `SELECT o.*, u.email AS customer_email, COALESCE(up.full_name, u.email) AS customer_name
         FROM orders o
         JOIN users u ON u.id = o.user_id
         LEFT JOIN user_profiles up ON up.user_id = u.id
         WHERE o.id = ?`
      )
      .get(id) as {
      id: number;
      order_number: string;
      user_id: number;
      address_snapshot_json: string;
      payment_method: string;
      status: string;
      subtotal_mrp: number;
      total_discount: number;
      delivery_fee: number;
      total_payable: number;
      created_at: string;
      updated_at: string;
      customer_email: string;
      customer_name: string;
    };
    const [order] = attachOrderItems([row]);
    res.json({ order });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === 'NOT_FOUND') {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (err.message === 'INSUFFICIENT_STOCK_TO_REOPEN') {
        res.status(409).json({
          error: 'Insufficient product stock to reopen this cancelled order.',
        });
        return;
      }
    }
    console.error('Update order status error:', err);
    res.status(500).json({ error: 'Unable to update order status.' });
  }
});

adminOrdersRouter.get('/customers', (_req, res) => {
  const customers = db
    .prepare(
      `SELECT u.id, u.email, u.role, u.is_active, u.created_at,
              COALESCE(p.full_name, '') AS full_name,
              COALESCE(p.phone, '') AS phone,
              COALESCE(p.gender, '') AS gender,
              COUNT(o.id) AS order_count,
              COALESCE(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total_payable ELSE 0 END), 0) AS total_spent
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       LEFT JOIN orders o ON o.user_id = u.id
       GROUP BY u.id
       ORDER BY u.id DESC`
    )
    .all();
  res.json({ customers });
});
