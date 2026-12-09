import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { CartState, WishlistItem } from '../types/store';
import { useAuth } from './AuthContext';

const EMPTY_CART: CartState = {
  cartId: null,
  items: [],
  summary: {
    itemCount: 0,
    subtotalMrp: 0,
    totalSelling: 0,
    totalDiscount: 0,
    deliveryFee: 0,
    freeDeliveryThreshold: 499,
    totalPayable: 0,
  },
};

interface CartContextValue {
  cart: CartState;
  wishlist: WishlistItem[];
  wishlistIds: Set<number>;
  isCartDrawerOpen: boolean;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  addToCart: (productId: number, quantity?: number, openDrawer?: boolean) => Promise<boolean>;
  updateCartQuantity: (itemId: number, quantity: number) => Promise<void>;
  removeCartItem: (itemId: number) => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, openAuthModal } = useAuth();
  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart(EMPTY_CART);
      return;
    }
    try {
      const data = await apiRequest<CartState>('/api/cart');
      setCart(data);
    } catch {
      setCart(EMPTY_CART);
    }
  }, [user]);

  const refreshWishlist = useCallback(async () => {
    if (!user) {
      setWishlist([]);
      return;
    }
    try {
      const data = await apiRequest<{ items: WishlistItem[] }>('/api/wishlist');
      setWishlist(data.items);
    } catch {
      setWishlist([]);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
    refreshWishlist();
  }, [refreshCart, refreshWishlist]);

  const addToCart = useCallback(
    async (productId: number, quantity = 1, openDrawer = true): Promise<boolean> => {
      if (!user) {
        showToast('Please sign in to save items to your shopping cart.');
        openAuthModal('login');
        return false;
      }
      try {
        const data = await apiRequest<CartState>('/api/cart/items', {
          method: 'POST',
          body: JSON.stringify({ productId, quantity }),
        });
        setCart(data);
        if (openDrawer) {
          setIsCartDrawerOpen(true);
        } else {
          showToast('Added to cart');
        }
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to add item to cart.');
        return false;
      }
    },
    [user, openAuthModal, showToast]
  );

  const updateCartQuantity = useCallback(
    async (itemId: number, quantity: number) => {
      try {
        const data = await apiRequest<CartState>(`/api/cart/items/${itemId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity }),
        });
        setCart(data);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to update quantity.');
      }
    },
    [showToast]
  );

  const removeCartItem = useCallback(
    async (itemId: number) => {
      try {
        const data = await apiRequest<CartState>(`/api/cart/items/${itemId}`, {
          method: 'DELETE',
        });
        setCart(data);
        showToast('Item removed from cart');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to remove item.');
      }
    },
    [showToast]
  );

  const wishlistIds = new Set(wishlist.map((w) => w.id));

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!user) {
        showToast('Please sign in to save items to your wishlist.');
        openAuthModal('login');
        return;
      }
      try {
        if (wishlistIds.has(productId)) {
          await apiRequest(`/api/wishlist/${productId}`, { method: 'DELETE' });
          showToast('Removed from wishlist');
        } else {
          await apiRequest(`/api/wishlist/${productId}`, { method: 'POST' });
          showToast('Saved to wishlist');
        }
        await refreshWishlist();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to update wishlist.');
      }
    },
    [user, wishlistIds, openAuthModal, refreshWishlist, showToast]
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        wishlist,
        wishlistIds,
        isCartDrawerOpen,
        toastMessage,
        showToast,
        openCartDrawer: () => setIsCartDrawerOpen(true),
        closeCartDrawer: () => setIsCartDrawerOpen(false),
        refreshCart,
        refreshWishlist,
        addToCart,
        updateCartQuantity,
        removeCartItem,
        toggleWishlist,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
