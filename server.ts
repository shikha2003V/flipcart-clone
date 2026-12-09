import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { accountsRouter } from './server/accounts/routes.ts';
import { cartRouter, wishlistRouter } from './server/cart/routes.ts';
import { resolveSafeUploadFile } from './server/core/security.ts';
import { adminOrdersRouter, ordersRouter } from './server/orders/routes.ts';
import { adminProductsRouter, productsRouter } from './server/products/routes.ts';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT ?? 3000) || 3000;

  app.set('trust proxy', true);
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Safe media file serving for uploaded product images
  app.get('/uploads/:filename', (req, res) => {
    const filePath = resolveSafeUploadFile(String(req.params.filename ?? ''));
    if (!filePath) {
      res.status(404).json({ error: 'Media file not found.' });
      return;
    }
    res.sendFile(filePath);
  });

  // Modular API routes
  app.use('/api/accounts', accountsRouter);
  app.use('/api', productsRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/wishlist', wishlistRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/admin', adminProductsRouter);
  app.use('/api/admin', adminOrdersRouter);

  // API 404 fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FlipKart Commerce server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
