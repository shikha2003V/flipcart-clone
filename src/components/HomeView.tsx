import { ArrowRight, PackageOpen, ShieldCheck, Tag, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Category, PageView, Product } from '../types/store';
import { HeroCarousel } from './HeroCarousel';
import { ProductCard } from './ProductCard';

interface HomeViewProps {
  categories: Category[];
  products: Product[];
  loading: boolean;
  onNavigate: (view: PageView) => void;
}

export function HomeView({ categories, products, loading, onNavigate }: HomeViewProps) {
  const { user } = useAuth();

  const featuredProducts = products.filter((p) => p.is_featured).slice(0, 4);
  const bestsellerProducts = products.filter((p) => p.is_bestseller).slice(0, 4);
  const discountedProducts = [...products]
    .filter((p) => p.discount_percent > 0)
    .sort((a, b) => b.discount_percent - a.discount_percent)
    .slice(0, 4);

  const fallbackShowcase = products.slice(0, 4);

  return (
    <div className="space-y-10 pb-12">
      {/* Category Navigation Bar */}
      {categories.length > 0 && (
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3 overflow-x-auto">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'catalog' })}
              className="px-3 py-1.5 rounded-md text-xs font-semibold bg-blue-50 text-[#2874F0] hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onNavigate({ name: 'catalog', category: cat.slug })}
                className="px-3 py-1.5 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {cat.name}
                {cat.product_count > 0 && (
                  <span className="ml-1.5 text-slate-400 tabular-nums">({cat.product_count})</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Hero Promotional Carousel */}
        <HeroCarousel onNavigate={onNavigate} />

        {/* Storefront Service Guarantees */}
        <section
          aria-label="Store commitments"
          className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white border border-slate-200 rounded-lg p-5"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-blue-50 text-[#2874F0] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Free Delivery Above ₹499</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Flat ₹40 shipping below threshold with step-by-step order status tracking.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-blue-50 text-[#2874F0] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Cash on Delivery Ready</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Verified inventory reservation at checkout with instant order confirmation ID.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-blue-50 text-[#2874F0] flex items-center justify-center shrink-0">
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Transparent MRP Savings</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every price, discount percentage, and stock count is verified server-side.
              </p>
            </div>
          </div>
        </section>

        {/* Loading State */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-white border border-slate-200 rounded-lg h-80 animate-pulse p-4">
                <div className="bg-slate-100 rounded h-44 mb-4" />
                <div className="bg-slate-100 rounded h-4 w-3/4 mb-2" />
                <div className="bg-slate-100 rounded h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          /* Clean Empty State when Admin has not added products yet */
          <section className="bg-white border border-slate-200 rounded-xl p-10 sm:p-14 text-center max-w-2xl mx-auto">
            <div className="w-14 h-14 rounded-xl bg-blue-50 text-[#2874F0] flex items-center justify-center mx-auto mb-4">
              <PackageOpen className="w-7 h-7" />
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 mb-2">
              No products cataloged yet
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              Only products published by a store administrator appear in this catalog. Sign in to the
              Admin Console to create categories, upload product images, and publish inventory.
            </p>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'admin', tab: 'products' })}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#2874F0] hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>{user?.role === 'admin' ? 'Add Products in Admin Console' : 'Open Admin Console'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>
        ) : (
          <>
            {/* Featured Products */}
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    {featuredProducts.length > 0 ? 'Featured Products' : 'Latest Arrivals'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Curated catalog selections with verified stock availability
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      featuredProducts.length > 0
                        ? { name: 'catalog', filter: 'featured' }
                        : { name: 'catalog' }
                    )
                  }
                  className="text-sm font-semibold text-[#2874F0] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <span>View all</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {(featuredProducts.length > 0 ? featuredProducts : fallbackShowcase).map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={(productId) => onNavigate({ name: 'product', productId })}
                  />
                ))}
              </div>
            </section>

            {/* Best-Selling Products */}
            {bestsellerProducts.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                      Best-Selling Products
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Top customer favorites across active departments
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'catalog', filter: 'bestseller' })}
                    className="text-sm font-semibold text-[#2874F0] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <span>Shop bestsellers</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {bestsellerProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={(productId) => onNavigate({ name: 'product', productId })}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Discount Offers */}
            {discountedProducts.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                      Top Discount Offers
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Highest percentage savings off original retail MRP
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'catalog', filter: 'deals' })}
                    className="text-sm font-semibold text-[#2874F0] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <span>All deals</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {discountedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={(productId) => onNavigate({ name: 'product', productId })}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
