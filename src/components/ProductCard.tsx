import { Heart, ShoppingCart, Star } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatINR } from '../lib/currency';
import type { Product } from '../types/store';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  onSelect: (productId: number) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const { addToCart, toggleWishlist, wishlistIds } = useCart();
  const isWishlisted = wishlistIds.has(product.id);
  const outOfStock = product.stock <= 0;

  return (
    <article className="group bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Image Frame (65-75% visual focus) */}
      <div className="relative aspect-[4/3] bg-slate-50 border-b border-slate-100 overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect(product.id)}
          className="w-full h-full block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2874F0]"
        >
          <SafeImage
            src={product.primary_image}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-md flex items-center justify-center transition-colors cursor-pointer bg-white/95 border border-slate-200/80 shadow-xs ${
            isWishlisted ? 'text-rose-600' : 'text-slate-500 hover:text-rose-600'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Product Metadata */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
            <span className="truncate">{product.category_name}</span>
            {product.brand && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{product.brand}</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect(product.id)}
            className="text-left w-full cursor-pointer"
          >
            <h3 className="font-display text-[15px] font-semibold text-slate-900 leading-snug line-clamp-2 group-hover:text-[#2874F0] transition-colors">
              {product.name}
            </h3>
          </button>

          {/* Rating & Stock */}
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-700 text-white font-semibold tabular-nums">
              <span>{product.rating.toFixed(1)}</span>
              <Star className="w-3 h-3 fill-current" />
            </span>
            {product.review_count > 0 && (
              <span className="text-slate-500 tabular-nums">({product.review_count})</span>
            )}
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className={outOfStock ? 'text-rose-600 font-medium' : 'text-slate-600'}>
              {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
            </span>
          </div>
        </div>

        {/* Pricing + CTA */}
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-lg font-bold text-slate-900 tabular-nums">
              {formatINR(product.selling_price)}
            </span>
            {product.original_price > product.selling_price && (
              <>
                <span className="text-xs text-slate-400 line-through tabular-nums">
                  {formatINR(product.original_price)}
                </span>
                <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                  {product.discount_percent}% off
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => addToCart(product.id, 1, true)}
            className={`w-full py-2 px-3 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              outOfStock
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-[#2874F0] hover:bg-blue-700 text-white cursor-pointer'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>{outOfStock ? 'Currently Unavailable' : 'Add to Cart'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
