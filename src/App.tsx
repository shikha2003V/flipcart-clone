import { useCallback, useEffect, useState } from 'react';
import { AccountView } from './components/AccountView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CatalogView } from './components/CatalogView';
import { CheckoutView, OrderConfirmationView } from './components/CheckoutView';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { Navbar } from './components/Navbar';
import { ProductDetailView } from './components/ProductDetailView';
import { AuthProvider } from './context/AuthContext';
import { CartProvider, useCart } from './context/CartContext';
import { apiRequest } from './lib/api';
import type { Category, Order, PageView, Product } from './types/store';

function StorefrontShell() {
  const { toastMessage } = useCart();
  const [view, setView] = useState<PageView>({ name: 'home' });
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const loadCatalogSummary = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [catRes, prodRes] = await Promise.all([
        apiRequest<{ categories: Category[] }>('/api/categories'),
        apiRequest<{ products: Product[] }>('/api/products'),
      ]);
      setCategories(catRes.categories);
      setProducts(prodRes.products);
    } catch {
      setCategories([]);
      setProducts([]);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    loadCatalogSummary();
  }, [loadCatalogSummary]);

  const navigate = useCallback((nextView: PageView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSearchSubmit = (q: string) => {
    setSearchQuery(q);
    navigate({ name: 'catalog', query: q });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        currentView={view}
        searchQuery={searchQuery}
        onSearchSubmit={handleSearchSubmit}
        onNavigate={navigate}
      />

      <main className="flex-1">
        {view.name === 'home' && (
          <HomeView
            categories={categories}
            products={products}
            loading={loadingCatalog}
            onNavigate={navigate}
          />
        )}

        {view.name === 'catalog' && (
          <CatalogView
            categories={categories}
            initialCategory={view.category}
            initialQuery={view.query ?? searchQuery}
            initialFilter={view.filter}
            onNavigate={navigate}
          />
        )}

        {view.name === 'product' && (
          <ProductDetailView productId={view.productId} onNavigate={navigate} />
        )}

        {view.name === 'checkout' && (
          <CheckoutView
            onNavigate={navigate}
            onOrderCompleted={async (order) => {
              setLastOrder(order);
              await loadCatalogSummary();
              navigate({ name: 'order-success', orderNumber: order.order_number });
            }}
          />
        )}

        {view.name === 'order-success' && lastOrder && (
          <OrderConfirmationView order={lastOrder} onNavigate={navigate} />
        )}

        {view.name === 'account' && (
          <AccountView activeTab={view.tab} onNavigate={navigate} />
        )}

        {view.name === 'admin' && (
          <AdminDashboardView
            activeTab={view.tab}
            onNavigate={navigate}
            onCatalogMutated={loadCatalogSummary}
          />
        )}
      </main>

      <Footer categories={categories} onNavigate={navigate} />

      <CartDrawer onNavigate={navigate} />
      <AuthModal />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-sm font-medium px-4 py-2.5 rounded-lg shadow-lg border border-slate-700"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <StorefrontShell />
      </CartProvider>
    </AuthProvider>
  );
}
