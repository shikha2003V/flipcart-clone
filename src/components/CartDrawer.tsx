import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatINR } from '../lib/currency';
import type { PageView } from '../types/store';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  onNavigate: (view: PageView) => void;
}

export function CartDrawer({ onNavigate }: CartDrawerProps) {
  const { user, openAuthModal } = useAuth();
  const {
    cart,
    isCartDrawerOpen,
    closeCartDrawer,
    updateCartQuantity,
    removeCartItem,
  } = useCart();

  if (!isCartDrawerOpen) return null;

  const hasStockIssues = cart.items.some((i) => i.stock_issue);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50" role="dialog" aria-modal="true" aria-label="Shopping Cart">
      <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl border-l border-slate-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Shopping Cart
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {cart.summary.itemCount} item{cart.summary.itemCount === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeCartDrawer}
            aria-label="Close cart drawer"
            className="w-9 h-9 rounded-md text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!user ? (
            <div className="text-center py-14 space-y-4">
              <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Sign in to access your cart
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Your shopping cart persists across sessions once signed in.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  closeCartDrawer();
                  openAuthModal('login');
                }}
                className="px-5 py-2.5 rounded-md bg-[#2874F0] text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
              >
                Sign In / Register
              </button>
            </div>
          ) : cart.items.length === 0 ? (
            <div className="text-center py-14 space-y-4">
              <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Your cart is empty
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Browse the catalog and add products to begin checkout.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  closeCartDrawer();
                  onNavigate({ name: 'catalog' });
                }}
                className="px-5 py-2.5 rounded-md bg-[#2874F0] text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
              >
                Browse Products
              </button>
            </div>
          ) : (
            cart.items.map((item) => (
              <div
                key={item.item_id}
                className="flex gap-3.5 pb-4 border-b border-slate-100 last:border-b-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    closeCartDrawer();
                    onNavigate({ name: 'product', productId: item.product_id });
                  }}
                  className="w-20 h-20 rounded-md overflow-hidden border border-slate-200 bg-slate-50 shrink-0 cursor-pointer"
                >
                  <SafeImage
                    src={item.primary_image}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </button>

                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      closeCartDrawer();
                      onNavigate({ name: 'product', productId: item.product_id });
                    }}
                    className="text-left text-sm font-semibold text-slate-900 hover:text-[#2874F0] line-clamp-1 cursor-pointer"
                  >
                    {item.name}
                  </button>
                  <p className="text-xs text-slate-500 mt-0.5">{item.category_name}</p>

                  <div className="flex items-baseline gap-2 mt-1.5">
                    <span className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatINR(item.line_total)}
                    </span>
                    {item.original_price > item.selling_price && (
                      <span className="text-xs text-slate-400 line-through tabular-nums">
                        {formatINR(item.line_mrp)}
                      </span>
                    )}
                  </div>

                  {item.stock_issue && (
                    <p className="text-xs text-rose-600 font-medium mt-1">
                      Only {item.stock} available in stock — adjust quantity to continue
                    </p>
                  )}

                  <div className="flex items-center justify-between mt-2.5">
                    <div className="inline-flex items-center border border-slate-300 rounded-md">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.item_id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.stock}
                        onClick={() => updateCartQuantity(item.item_id, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeCartItem(item.item_id)}
                      className="text-xs font-medium text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Cart Summary Footer */}
        {user && cart.items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 p-5 space-y-3">
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Subtotal (MRP)</span>
                <span className="tabular-nums">{formatINR(cart.summary.subtotalMrp)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Product Discount</span>
                <span className="tabular-nums">- {formatINR(cart.summary.totalDiscount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Fee</span>
                <span className="tabular-nums">
                  {cart.summary.deliveryFee === 0 ? 'FREE' : formatINR(cart.summary.deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(cart.summary.totalPayable)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={hasStockIssues}
              onClick={() => {
                closeCartDrawer();
                onNavigate({ name: 'checkout' });
              }}
              className="w-full py-3 px-4 rounded-md bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 text-sm font-bold transition-colors cursor-pointer"
            >
              {hasStockIssues ? 'Resolve Stock Limits First' : 'Proceed to Checkout'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
