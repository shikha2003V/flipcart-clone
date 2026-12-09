import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatINR } from '../lib/currency';
import type { PageView, Product } from '../types/store';
import { SafeImage } from './SafeImage';

interface ProductDetailViewProps {
  productId: number;
  onNavigate: (view: PageView) => void;
}

export function ProductDetailView({ productId, onNavigate }: ProductDetailViewProps) {
  const { addToCart, toggleWishlist, wishlistIds } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState<string>('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<{ product: Product }>(`/api/products/${productId}`)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setActiveImage(res.product.primary_image || res.product.images[0]?.image_url || '');
        setQuantity(1);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Product unavailable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border border-slate-200 rounded-xl h-96 animate-pulse" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-10">
          <h1 className="font-display text-xl font-bold text-slate-900 mb-2">
            Product not available
          </h1>
          <p className="text-sm text-slate-600 mb-6">{error || 'This item could not be found.'}</p>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'catalog' })}
            className="px-5 py-2.5 rounded-md bg-[#2874F0] text-white text-sm font-semibold cursor-pointer"
          >
            Back to Catalog
          </button>
        </div>
      </div>
    );
  }

  const isWishlisted = wishlistIds.has(product.id);
  const outOfStock = product.stock <= 0;
  const savings = Math.max(0, product.original_price - product.selling_price);

  const handleBuyNow = async () => {
    const ok = await addToCart(product.id, quantity, false);
    if (ok) {
      onNavigate({ name: 'checkout' });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <button
          type="button"
          onClick={() => onNavigate({ name: 'catalog' })}
          className="inline-flex items-center gap-1 text-[#2874F0] font-semibold hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Catalog</span>
        </button>
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={() => onNavigate({ name: 'catalog', category: product.category_slug })}
          className="hover:text-slate-800 cursor-pointer"
        >
          {product.category_name}
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-slate-700 truncate max-w-xs">{product.name}</span>
      </div>

      {/* Contiguous Purchase Module */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Image Gallery */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="aspect-[4/3] bg-slate-50 border border-slate-200 rounded-lg overflow-hidden">
            <SafeImage
              src={activeImage}
              alt={product.name}
              fallbackLabel={product.name}
              className="w-full h-full object-cover"
            />
          </div>

          {product.images.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(img.image_url)}
                  className={`w-16 h-16 rounded-md overflow-hidden border-2 shrink-0 cursor-pointer transition-colors ${
                    activeImage === img.image_url
                      ? 'border-[#2874F0]'
                      : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <SafeImage
                    src={img.image_url}
                    alt={`${product.name} preview`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Purchase Controls & Info */}
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-2 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{product.category_name}</span>
              {product.brand && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-700">{product.brand}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>Added {formatDate(product.created_at)}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              {product.name}
            </h1>

            <div className="flex items-center gap-3 pt-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-700 text-white text-xs font-semibold tabular-nums">
                <span>{product.rating.toFixed(1)}</span>
                <Star className="w-3 h-3 fill-current" />
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                {product.review_count} rating{product.review_count === 1 ? '' : 's'}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span
                className={`text-xs font-semibold ${
                  outOfStock
                    ? 'text-rose-600'
                    : product.stock <= 5
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {outOfStock
                  ? 'Out of stock'
                  : product.stock <= 5
                    ? `Only ${product.stock} left in stock`
                    : `In stock (${product.stock} units available)`}
              </span>
            </div>
          </div>

          {/* Pricing Block */}
          <div className="space-y-1">
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-3xl font-bold text-slate-900 tabular-nums">
                {formatINR(product.selling_price)}
              </span>
              {product.original_price > product.selling_price && (
                <>
                  <span className="text-base text-slate-400 line-through tabular-nums">
                    {formatINR(product.original_price)}
                  </span>
                  <span className="text-sm font-semibold text-emerald-700 tabular-nums">
                    {product.discount_percent}% off (Save {formatINR(savings)})
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-500">Inclusive of all taxes · Cash on Delivery available</p>
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-4 pt-2">
            {!outOfStock && (
              <div className="flex items-center gap-4">
                <span className="text-xs font-semibold text-slate-700">Quantity</span>
                <div className="inline-flex items-center border border-slate-300 rounded-md bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                    className="w-9 h-9 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                    disabled={quantity >= product.stock}
                    aria-label="Increase quantity"
                    className="w-9 h-9 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(product.id, quantity, true)}
                className="flex-1 min-w-[180px] py-3 px-5 rounded-md bg-[#2874F0] hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>{outOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
              </button>

              <button
                type="button"
                disabled={outOfStock}
                onClick={handleBuyNow}
                className="flex-1 min-w-[180px] py-3 px-5 rounded-md bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                <span>Buy Now (COD)</span>
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className={`py-3 px-4 rounded-md border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isWishlisted
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                <span>{isWishlisted ? 'Saved' : 'Wishlist'}</span>
              </button>
            </div>
          </div>

          {/* Delivery Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-100 text-xs text-slate-600">
            <div className="flex items-center gap-2.5 p-3 rounded-md bg-slate-50 border border-slate-200/70">
              <Truck className="w-4 h-4 text-[#2874F0] shrink-0" />
              <span>Free delivery on orders ₹499 or more</span>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-md bg-slate-50 border border-slate-200/70">
              <ShieldCheck className="w-4 h-4 text-[#2874F0] shrink-0" />
              <span>Pay via Cash on Delivery on doorstep arrival</span>
            </div>
          </div>

          {/* Description */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <h2 className="font-display text-sm font-bold text-slate-900">Product Description</h2>
            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {product.description || 'No additional description provided by administrator.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
