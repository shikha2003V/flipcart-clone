import { useEffect, useState } from 'react';
import { Filter, PackageSearch, RotateCcw } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Category, PageView, Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  categories: Category[];
  initialCategory?: string;
  initialQuery?: string;
  initialFilter?: 'featured' | 'bestseller' | 'deals';
  onNavigate: (view: PageView) => void;
}

export function CatalogView({
  categories,
  initialCategory = '',
  initialQuery = '',
  initialFilter,
  onNavigate,
}: CatalogViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [minDiscount, setMinDiscount] = useState(initialFilter === 'deals' ? '10' : '');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onlyFeatured, setOnlyFeatured] = useState(initialFilter === 'featured');
  const [onlyBestseller, setOnlyBestseller] = useState(initialFilter === 'bestseller');
  const [sortBy, setSortBy] = useState(
    initialFilter === 'deals' ? 'discount_desc' : 'newest'
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (selectedCategory) params.set('category', selectedCategory);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (minRating) params.set('minRating', minRating);
    if (minDiscount) params.set('minDiscount', minDiscount);
    if (inStockOnly) params.set('inStock', 'true');
    if (onlyFeatured) params.set('featured', 'true');
    if (onlyBestseller) params.set('bestseller', 'true');
    params.set('sort', sortBy);

    apiRequest<{ products: Product[] }>(`/api/products?${params.toString()}`)
      .then((res) => {
        if (active) setProducts(res.products);
      })
      .catch(() => {
        if (active) setProducts([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    query,
    selectedCategory,
    minPrice,
    maxPrice,
    minRating,
    minDiscount,
    inStockOnly,
    onlyFeatured,
    onlyBestseller,
    sortBy,
  ]);

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('');
    setMinPrice('');
    setMaxPrice('');
    setMinRating('');
    setMinDiscount('');
    setInStockOnly(false);
    setOnlyFeatured(false);
    setOnlyBestseller(false);
    setSortBy('newest');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar Filters */}
        <aside className="w-full lg:w-64 shrink-0 bg-white border border-slate-200 rounded-lg p-5 h-fit space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 font-display font-bold text-slate-900 text-sm">
              <Filter className="w-4 h-4 text-[#2874F0]" />
              <span>Filters</span>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-[#2874F0] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Search</label>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name or brand..."
              className="w-full h-9 px-3 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#2874F0]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Category</label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full h-9 px-2.5 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#2874F0]"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name} ({c.product_count})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">Price Range (₹)</span>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min"
                className="w-full h-9 px-2.5 rounded-md border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#2874F0]"
              />
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max"
                className="w-full h-9 px-2.5 rounded-md border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#2874F0]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Minimum Rating
            </label>
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="w-full h-9 px-2.5 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#2874F0]"
            >
              <option value="">Any Rating</option>
              <option value="4">4★ &amp; above</option>
              <option value="3">3★ &amp; above</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Discount Offer
            </label>
            <select
              value={minDiscount}
              onChange={(e) => setMinDiscount(e.target.value)}
              className="w-full h-9 px-2.5 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#2874F0]"
            >
              <option value="">Any Discount</option>
              <option value="10">10% or more</option>
              <option value="25">25% or more</option>
              <option value="40">40% or more</option>
            </select>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded border-slate-300 text-[#2874F0]"
              />
              <span>In stock only</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFeatured}
                onChange={(e) => setOnlyFeatured(e.target.checked)}
                className="rounded border-slate-300 text-[#2874F0]"
              />
              <span>Featured only</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyBestseller}
                onChange={(e) => setOnlyBestseller(e.target.checked)}
                className="rounded border-slate-300 text-[#2874F0]"
              />
              <span>Bestsellers only</span>
            </label>
          </div>
        </aside>

        {/* Product Results */}
        <div className="flex-1 space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900">
                {selectedCategory
                  ? categories.find((c) => c.slug === selectedCategory)?.name || 'Category'
                  : 'All Products'}
              </h1>
              <p className="text-xs text-slate-500 tabular-nums">
                {loading ? 'Loading catalog...' : `${products.length} product(s) found`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="catalog-sort" className="text-xs font-medium text-slate-600">
                Sort by:
              </label>
              <select
                id="catalog-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="h-9 px-3 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#2874F0]"
              >
                <option value="newest">Newest First</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="discount_desc">Highest Discount</option>
                <option value="rating_desc">Highest Rated</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="bg-white border border-slate-200 rounded-lg h-80 animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
              <PackageSearch className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h2 className="font-display text-lg font-bold text-slate-900 mb-1">
                No matching products
              </h2>
              <p className="text-sm text-slate-500 mb-5">
                Try clearing your filters or ask an administrator to publish products to this category.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-md bg-[#2874F0] text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={(productId) => onNavigate({ name: 'product', productId })}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
