import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  FolderTree,
  LayoutDashboard,
  Lock,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatINR } from '../lib/currency';
import type {
  AdminCustomer,
  AdminOverview,
  Category,
  Order,
  OrderStatus,
  PageView,
  Product,
  User,
} from '../types/store';
import { SafeImage } from './SafeImage';

interface AdminDashboardViewProps {
  activeTab: 'overview' | 'products' | 'categories' | 'orders' | 'customers';
  onNavigate: (view: PageView) => void;
  onCatalogMutated: () => Promise<void>;
}

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Shipped',
  'Delivered',
  'Cancelled',
];

function AdminAuthGate({ onAuthenticated }: { onAuthenticated: () => void }) {
  const { user, setAuthenticatedSession, logout } = useAuth();
  const [statusLoading, setStatusLoading] = useState(true);
  const [hasAdminAccount, setHasAdminAccount] = useState(true);
  const [envPasscodeConfigured, setEnvPasscodeConfigured] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ hasAdminAccount: boolean; envPasscodeConfigured: boolean }>(
      '/api/accounts/admin-status'
    )
      .then((res) => {
        setHasAdminAccount(res.hasAdminAccount);
        setEnvPasscodeConfigured(res.envPasscodeConfigured);
      })
      .catch(() => {})
      .finally(() => setStatusLoading(false));
  }, []);

  const showBootstrap = !hasAdminAccount && !envPasscodeConfigured;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (showBootstrap) {
        const res = await apiRequest<{ token: string; user: User }>(
          '/api/accounts/admin-bootstrap',
          {
            method: 'POST',
            body: JSON.stringify({ fullName, email, password }),
          }
        );
        setAuthenticatedSession(res.token, res.user);
      } else {
        const res = await apiRequest<{ token: string; user: User }>(
          '/api/accounts/admin-login',
          {
            method: 'POST',
            body: JSON.stringify(
              envPasscodeConfigured ? { passcode, email } : { email, password }
            ),
          }
        );
        setAuthenticatedSession(res.token, res.user);
      }
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate administrator.');
    } finally {
      setSubmitting(false);
    }
  };

  if (statusLoading) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center text-sm text-slate-500">
        Verifying administrator access...
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-slate-200 rounded-xl p-7 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#2874F0] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">
              {showBootstrap ? 'Claim Store Administrator' : 'Administrator Sign In'}
            </h1>
            <p className="text-xs text-slate-500">
              {showBootstrap
                ? 'First-run setup: create the primary administrator account.'
                : 'Authorized store administrators only.'}
            </p>
          </div>
        </div>

        {user && user.role !== 'admin' && (
          <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between gap-2">
            <span>Currently signed in as customer ({user.email}).</span>
            <button
              type="button"
              onClick={() => logout()}
              className="font-semibold underline cursor-pointer shrink-0"
            >
              Sign out
            </button>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {showBootstrap && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Administrator Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Store Admin"
                className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm"
              />
            </div>
          )}

          {!envPasscodeConfigured && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Administrator Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@store.com"
                className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm"
              />
            </div>
          )}

          {envPasscodeConfigured ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admin Access Passcode
              </label>
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter configured ADMIN_ACCESS_PASSCODE"
                className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {showBootstrap ? 'Create Admin Password (min 8 chars)' : 'Password'}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-md bg-[#2874F0] hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
          >
            {submitting
              ? 'Verifying...'
              : showBootstrap
                ? 'Claim Administrator Access'
                : 'Sign In to Admin Console'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdminDashboardView({
  activeTab,
  onNavigate,
  onCatalogMutated,
}: AdminDashboardViewProps) {
  const { user } = useAuth();
  const { showToast } = useCart();

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [loading, setLoading] = useState(false);

  // Category Form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Product Form Modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [prodForm, setProdForm] = useState({
    name: '',
    brand: '',
    categoryId: '',
    description: '',
    originalPrice: '',
    sellingPrice: '',
    stock: '',
    rating: '4.5',
    reviewCount: '0',
    isFeatured: false,
    isBestseller: false,
    isActive: true,
    images: [] as Array<{ url: string; isPrimary: boolean }>,
  });
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    try {
      const [ov, cats, prods, ords, custs] = await Promise.all([
        apiRequest<AdminOverview>('/api/admin/overview'),
        apiRequest<{ categories: Category[] }>('/api/admin/categories'),
        apiRequest<{ products: Product[] }>('/api/admin/products'),
        apiRequest<{ orders: Order[] }>('/api/admin/orders'),
        apiRequest<{ customers: AdminCustomer[] }>('/api/admin/customers'),
      ]);
      setOverview(ov);
      setCategories(cats.categories);
      setProducts(prods.products);
      setOrders(ords.orders);
      setCustomers(custs.customers);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (!user || user.role !== 'admin') {
    return <AdminAuthGate onAuthenticated={loadAdminData} />;
  }

  const openNewProductForm = () => {
    setEditingProduct(null);
    setProdForm({
      name: '',
      brand: '',
      categoryId: categories[0] ? String(categories[0].id) : '',
      description: '',
      originalPrice: '',
      sellingPrice: '',
      stock: '10',
      rating: '4.5',
      reviewCount: '0',
      isFeatured: true,
      isBestseller: false,
      isActive: true,
      images: [],
    });
    setImageUrlInput('');
    setShowProductForm(true);
  };

  const openEditProductForm = (p: Product) => {
    setEditingProduct(p);
    setProdForm({
      name: p.name,
      brand: p.brand,
      categoryId: String(p.category_id),
      description: p.description,
      originalPrice: String(p.original_price),
      sellingPrice: String(p.selling_price),
      stock: String(p.stock),
      rating: String(p.rating),
      reviewCount: String(p.review_count),
      isFeatured: p.is_featured,
      isBestseller: p.is_bestseller,
      isActive: p.is_active,
      images: p.images.map((i) => ({ url: i.image_url, isPrimary: Boolean(i.is_primary) })),
    });
    setImageUrlInput('');
    setShowProductForm(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingImages(true);
    try {
      const uploaded: Array<{ url: string; isPrimary: boolean }> = [];
      for (const file of Array.from(files)) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read image file'));
          reader.readAsDataURL(file);
        });
        const res = await apiRequest<{ url: string }>('/api/admin/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl }),
        });
        uploaded.push({
          url: res.url,
          isPrimary: prodForm.images.length === 0 && uploaded.length === 0,
        });
      }
      setProdForm((prev) => ({
        ...prev,
        images: [...prev.images, ...uploaded],
      }));
      showToast(`Uploaded ${uploaded.length} image(s)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const url = imageUrlInput.trim();
    if (!url) return;
    setProdForm((prev) => ({
      ...prev,
      images: [...prev.images, { url, isPrimary: prev.images.length === 0 }],
    }));
    setImageUrlInput('');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: prodForm.name,
        brand: prodForm.brand,
        categoryId: Number(prodForm.categoryId),
        description: prodForm.description,
        originalPrice: Number(prodForm.originalPrice),
        sellingPrice: Number(prodForm.sellingPrice),
        stock: Number(prodForm.stock),
        rating: Number(prodForm.rating),
        reviewCount: Number(prodForm.reviewCount),
        isFeatured: prodForm.isFeatured,
        isBestseller: prodForm.isBestseller,
        isActive: prodForm.isActive,
        images: prodForm.images,
      };

      if (editingProduct) {
        await apiRequest(`/api/admin/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Product updated');
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Product published to storefront');
      }

      setShowProductForm(false);
      await loadAdminData();
      await onCatalogMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save product.');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    try {
      const res = await apiRequest<{ archived?: boolean; message?: string }>(
        `/api/admin/products/${id}`,
        { method: 'DELETE' }
      );
      showToast(res.message || 'Product deleted');
      await loadAdminData();
      await onCatalogMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete product.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName, description: catDesc }),
      });
      setCatName('');
      setCatDesc('');
      showToast('Category created');
      await loadAdminData();
      await onCatalogMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create category.');
    }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      await apiRequest(`/api/admin/categories/${id}`, { method: 'DELETE' });
      showToast('Category deleted');
      await loadAdminData();
      await onCatalogMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete category.');
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: OrderStatus) => {
    try {
      await apiRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Order marked ${status}`);
      await loadAdminData();
      await onCatalogMutated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update order status.');
    }
  };

  const navItems: Array<{
    id: 'overview' | 'products' | 'categories' | 'orders' | 'customers';
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'overview', label: 'Overview & Sales', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'products', label: `Products (${products.length})`, icon: <Package className="w-4 h-4" /> },
    { id: 'categories', label: `Categories (${categories.length})`, icon: <FolderTree className="w-4 h-4" /> },
    { id: 'orders', label: `Orders (${orders.length})`, icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'customers', label: `Customers (${customers.length})`, icon: <Users className="w-4 h-4" /> },
  ];

  const liveDiscount =
    Number(prodForm.originalPrice) > 0 &&
    Number(prodForm.sellingPrice) > 0 &&
    Number(prodForm.sellingPrice) <= Number(prodForm.originalPrice)
      ? Math.round(
          ((Number(prodForm.originalPrice) - Number(prodForm.sellingPrice)) /
            Number(prodForm.originalPrice)) *
            100
        )
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Admin Header & Tabs */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Store Administrator Console
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Signed in as {user.email} · Manage inventory, categories, orders, and sales metrics
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
          {navItems.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate({ name: 'admin', tab: tab.id })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-[#2874F0] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {loading && !overview ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-500">
          Loading dashboard...
        </div>
      ) : null}

      {/* TAB 1: OVERVIEW & SALES REPORTS */}
      {activeTab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs font-medium text-slate-500">Total Users</p>
              <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {overview.metrics.totalUsers}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {overview.metrics.totalCustomers} registered customer(s)
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs font-medium text-slate-500">Total Products</p>
              <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {overview.metrics.totalProducts}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {overview.metrics.outOfStock} out of stock · {overview.metrics.lowStock} low stock
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs font-medium text-slate-500">Total Orders</p>
              <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {overview.metrics.totalOrders}
              </p>
              <p className="text-xs text-slate-500 mt-1">All fulfillment states</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs font-medium text-slate-500">Total Sales (Active)</p>
              <p className="font-display text-2xl font-bold text-[#2874F0] tabular-nums mt-1">
                {formatINR(overview.metrics.totalSales)}
              </p>
              <p className="text-xs text-emerald-700 mt-1 tabular-nums">
                Delivered: {formatINR(overview.metrics.deliveredSales)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sales by Category */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <BarChart3 className="w-4 h-4 text-[#2874F0]" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Category Sales Report
                </h2>
              </div>
              {overview.categorySales.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  No category sales recorded yet.
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                      <th className="py-2 font-medium">Category</th>
                      <th className="py-2 font-medium text-right">Units Sold</th>
                      <th className="py-2 font-medium text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.categorySales.map((row) => (
                      <tr key={row.category_name}>
                        <td className="py-2.5 font-medium text-slate-900">{row.category_name}</td>
                        <td className="py-2.5 text-right tabular-nums text-slate-600">
                          {row.units_sold}
                        </td>
                        <td className="py-2.5 text-right tabular-nums font-semibold text-slate-900">
                          {formatINR(row.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            {/* Recent Orders */}
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
                Recent Orders
              </h2>
              {overview.recentOrders.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No orders placed yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {overview.recentOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="py-2.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-slate-900">
                          {ord.order_number}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{ord.customer_name}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-semibold text-slate-900 tabular-nums">
                          {formatINR(ord.total_payable)}
                        </p>
                        <p className="text-xs text-slate-500">{ord.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS & STOCK */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Product Inventory ({products.length})
              </h2>
              <p className="text-xs text-slate-500">
                Only active products published here appear on the customer storefront.
              </p>
            </div>
            <button
              type="button"
              disabled={categories.length === 0}
              onClick={openNewProductForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#2874F0] hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </button>
          </div>

          {categories.length === 0 && (
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-center justify-between gap-4">
              <span>Create at least one product category before adding products.</span>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'admin', tab: 'categories' })}
                className="px-3 py-1.5 rounded-md bg-amber-600 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                Create Category
              </button>
            </div>
          )}

          {showProductForm && (
            <form
              onSubmit={handleSaveProduct}
              className="bg-white border border-slate-200 rounded-lg p-6 space-y-5 shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-display text-base font-bold text-slate-900">
                  {editingProduct ? `Edit Product: ${editingProduct.name}` : 'Publish New Product'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    placeholder="e.g. Sony WH-1000XM5 Wireless Headphones"
                    className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    required
                    value={prodForm.categoryId}
                    onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })}
                    className="w-full h-10 px-2.5 rounded-md border border-slate-300 text-sm bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
                  <input
                    type="text"
                    value={prodForm.brand}
                    onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })}
                    placeholder="e.g. Sony"
                    className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Original Price (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    required
                    value={prodForm.originalPrice}
                    onChange={(e) => setProdForm({ ...prodForm, originalPrice: e.target.value })}
                    className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Selling Price (₹){' '}
                    {liveDiscount > 0 && (
                      <span className="text-emerald-700">({liveDiscount}% off)</span>
                    )}
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    required
                    value={prodForm.sellingPrice}
                    onChange={(e) => setProdForm({ ...prodForm, sellingPrice: e.target.value })}
                    className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Available Stock
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={prodForm.stock}
                    onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })}
                    className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Rating (0–5)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    step="0.1"
                    value={prodForm.rating}
                    onChange={(e) => setProdForm({ ...prodForm, rating: e.target.value })}
                    className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  placeholder="Product specifications, dimensions, warranty, and highlights..."
                  className="w-full p-3 rounded-md border border-slate-300 text-sm"
                />
              </div>

              {/* Product Image Upload & URL Management */}
              <div className="space-y-3 p-4 rounded-md bg-slate-50 border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-800">
                    Product Images (Upload PNG/JPEG/WebP or add URL)
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#2874F0]" />
                    <span>{uploadingImages ? 'Uploading...' : 'Upload Image Files'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste https:// image URL"
                    className="flex-1 h-9 px-3 rounded-md border border-slate-300 bg-white text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="px-3 py-1.5 rounded-md bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    Add URL
                  </button>
                </div>

                {prodForm.images.length > 0 && (
                  <div className="flex flex-wrap gap-3 pt-1">
                    {prodForm.images.map((img, idx) => (
                      <div
                        key={`${img.url}-${idx}`}
                        className={`relative w-24 rounded-md border p-1 bg-white ${
                          img.isPrimary ? 'border-[#2874F0]' : 'border-slate-200'
                        }`}
                      >
                        <SafeImage
                          src={img.url}
                          alt="Product upload preview"
                          className="w-full h-16 object-cover rounded"
                        />
                        <div className="flex items-center justify-between mt-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              setProdForm((prev) => ({
                                ...prev,
                                images: prev.images.map((item, i) => ({
                                  ...item,
                                  isPrimary: i === idx,
                                })),
                              }))
                            }
                            className={`cursor-pointer ${
                              img.isPrimary ? 'text-[#2874F0] font-bold' : 'text-slate-500'
                            }`}
                          >
                            {img.isPrimary ? 'Primary' : 'Set Main'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setProdForm((prev) => ({
                                ...prev,
                                images: prev.images.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-rose-600 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.isFeatured}
                    onChange={(e) => setProdForm({ ...prodForm, isFeatured: e.target.checked })}
                  />
                  <span>Featured on Homepage</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.isBestseller}
                    onChange={(e) => setProdForm({ ...prodForm, isBestseller: e.target.checked })}
                  />
                  <span>Best-Selling Product</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.isActive}
                    onChange={(e) => setProdForm({ ...prodForm, isActive: e.target.checked })}
                  />
                  <span>Active (Visible in Store)</span>
                </label>
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-md bg-[#2874F0] hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
              >
                {editingProduct ? 'Save Product Updates' : 'Publish Product'}
              </button>
            </form>
          )}

          {/* Product Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            {products.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No products created yet. Click &ldquo;Add Product&rdquo; above to add inventory.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 bg-slate-50 border-b border-slate-200">
                    <th className="py-3 px-4 font-semibold">Product</th>
                    <th className="py-3 px-4 font-semibold">Category</th>
                    <th className="py-3 px-4 font-semibold text-right">MRP</th>
                    <th className="py-3 px-4 font-semibold text-right">Selling Price</th>
                    <th className="py-3 px-4 font-semibold text-right">Stock</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded border border-slate-200 overflow-hidden bg-slate-50 shrink-0">
                            <SafeImage
                              src={p.primary_image}
                              alt={p.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate max-w-[220px]">
                              {p.name}
                            </p>
                            <p className="text-xs text-slate-500">{p.brand || 'No brand'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{p.category_name}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-400">
                        {formatINR(p.original_price)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900">
                        {formatINR(p.selling_price)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <span
                          className={
                            p.stock === 0
                              ? 'text-rose-600 font-semibold'
                              : p.stock <= 5
                                ? 'text-amber-700 font-semibold'
                                : 'text-slate-700'
                          }
                        >
                          {p.stock}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {p.is_active ? (
                          <span className="text-emerald-700 font-semibold">Active</span>
                        ) : (
                          <span className="text-slate-400">Hidden</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditProductForm(p)}
                          className="text-xs font-semibold text-[#2874F0] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CATEGORIES */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateCategory}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-900 border-b border-slate-100 pb-2">
              Add Category
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category Name
              </label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Electronics"
                className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description (Optional)
              </label>
              <textarea
                rows={2}
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Smartphones, audio, laptops..."
                className="w-full p-2.5 rounded-md border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-md bg-[#2874F0] hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
            >
              Create Category
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
            {categories.length === 0 ? (
              <p className="p-10 text-center text-sm text-slate-500">
                No categories created yet.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 bg-slate-50 border-b border-slate-200">
                    <th className="py-3 px-4 font-semibold">Category</th>
                    <th className="py-3 px-4 font-semibold">Description</th>
                    <th className="py-3 px-4 font-semibold text-right">Products</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {categories.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                      <td className="py-3 px-4 text-xs text-slate-500">{c.description || '—'}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                        {c.product_count}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(c.id)}
                          className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS */}
      {activeTab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {orders.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">
              No customer orders have been placed yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {orders.map((order) => (
                <div key={order.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono font-bold text-slate-900">
                          {order.order_number}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs text-slate-600">
                          {order.customer_name} ({order.customer_email})
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs text-slate-500">
                          {formatDate(order.created_at)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Ship to: {order.address.recipient_name}, {order.address.address_line1},{' '}
                        {order.address.city}, {order.address.state} — {order.address.postal_code} (
                        {order.address.phone})
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-bold text-slate-900 tabular-nums">
                        {formatINR(order.total_payable)}
                      </span>
                      <select
                        value={order.status}
                        onChange={(e) =>
                          handleUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                        }
                        aria-label={`Update status for ${order.order_number}`}
                        className="h-9 px-2.5 rounded-md border border-slate-300 text-xs font-semibold bg-white"
                      >
                        {ALL_ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="bg-slate-50 rounded-md p-3 text-xs text-slate-600 space-y-1">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex justify-between">
                        <span>
                          {item.product_name_snapshot} × {item.quantity}
                        </span>
                        <span className="tabular-nums font-medium text-slate-800">
                          {formatINR(item.line_total)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CUSTOMERS */}
      {activeTab === 'customers' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          {customers.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No users registered yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 bg-slate-50 border-b border-slate-200">
                  <th className="py-3 px-4 font-semibold">Name</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Phone</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold text-right">Orders</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Spend</th>
                  <th className="py-3 px-4 font-semibold text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {c.full_name || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{c.email}</td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums">{c.phone || '—'}</td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700 capitalize">
                      {c.role}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                      {c.order_count}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900">
                      {formatINR(c.total_spent)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs text-slate-500">
                      {formatDate(c.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
