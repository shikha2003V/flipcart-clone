import React, { useState } from 'react';
import {
  LogOut,
  Menu,
  Search,
  ShoppingCart,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import type { PageView } from '../types/store';

interface NavbarProps {
  currentView: PageView;
  searchQuery: string;
  onSearchSubmit: (q: string) => void;
  onNavigate: (view: PageView) => void;
}

export function Navbar({
  currentView,
  searchQuery,
  onSearchSubmit,
  onNavigate,
}: NavbarProps) {
  const { user, openAuthModal, logout } = useAuth();
  const { cart, openCartDrawer } = useCart();
  const [draftQuery, setDraftQuery] = useState(searchQuery);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(draftQuery.trim());
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#2874F0] text-white border-b border-blue-700/40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate({ name: 'home' })}
          className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded px-1"
        >
          FlipKart
        </button>

        {/* Zone 2: Search + Concise Single-Line Navigation */}
        <div className="hidden md:flex items-center flex-1 max-w-2xl gap-6">
          <form onSubmit={handleSearch} className="relative flex-1 min-w-[220px]">
            <input
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Search for products, brands and more"
              aria-label="Search products"
              className="w-full h-10 pl-4 pr-10 rounded-md bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            />
            <button
              type="submit"
              aria-label="Submit search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#2874F0] hover:bg-blue-50 rounded transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          <nav aria-label="Primary navigation" className="flex items-center gap-5 text-sm font-medium">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'catalog' })}
              className={`whitespace-nowrap shrink-0 hover:underline underline-offset-4 cursor-pointer transition-opacity ${
                currentView.name === 'catalog' ? 'text-white font-semibold underline' : 'text-blue-50'
              }`}
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  openAuthModal('login');
                } else {
                  onNavigate({ name: 'account', tab: 'wishlist' });
                }
              }}
              className={`whitespace-nowrap shrink-0 hover:underline underline-offset-4 cursor-pointer transition-opacity ${
                currentView.name === 'account' && currentView.tab === 'wishlist'
                  ? 'text-white font-semibold underline'
                  : 'text-blue-50'
              }`}
            >
              Wishlist
            </button>
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  openAuthModal('login');
                } else {
                  onNavigate({ name: 'account', tab: 'orders' });
                }
              }}
              className={`whitespace-nowrap shrink-0 hover:underline underline-offset-4 cursor-pointer transition-opacity ${
                currentView.name === 'account' && currentView.tab === 'orders'
                  ? 'text-white font-semibold underline'
                  : 'text-blue-50'
              }`}
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'admin', tab: 'overview' })}
              className={`whitespace-nowrap shrink-0 hover:underline underline-offset-4 cursor-pointer transition-opacity ${
                currentView.name === 'admin' ? 'text-amber-200 font-semibold underline' : 'text-blue-50'
              }`}
            >
              Admin
            </button>
          </nav>
        </div>

        {/* Zone 3: Primary Account & Cart Actions */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  user.role === 'admin'
                    ? onNavigate({ name: 'admin', tab: 'overview' })
                    : onNavigate({ name: 'account', tab: 'profile' })
                }
                className="flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium text-white hover:bg-blue-700/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-4 h-4" />
                <span className="max-w-[120px] truncate">
                  {user.full_name || user.email.split('@')[0]}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  logout();
                  if (currentView.name === 'admin' || currentView.name === 'account' || currentView.name === 'checkout') {
                    onNavigate({ name: 'home' });
                  }
                }}
                aria-label="Sign out"
                title="Sign out"
                className="p-2 rounded-md text-blue-100 hover:text-white hover:bg-blue-700/60 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="hidden sm:inline-flex items-center px-4 py-2 rounded-md bg-white text-[#2874F0] text-sm font-semibold hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={openCartDrawer}
            aria-label={`Open shopping cart with ${cart.summary.itemCount} items`}
            className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-blue-700/70 hover:bg-blue-800/80 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Cart</span>
            {cart.summary.itemCount > 0 && (
              <span className="tabular-nums font-mono text-xs bg-amber-400 text-slate-950 font-bold px-1.5 py-0.5 rounded">
                {cart.summary.itemCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-md hover:bg-blue-700/60 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white text-slate-900 border-t border-slate-200 px-4 py-4 space-y-3 shadow-lg">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Search products..."
              className="w-full h-11 pl-3 pr-10 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#2874F0]"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#2874F0]"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                onNavigate({ name: 'catalog' });
                setMobileMenuOpen(false);
              }}
              className="text-left px-3 py-2.5 rounded-md bg-slate-50 hover:bg-slate-100"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => {
                if (!user) openAuthModal('login');
                else onNavigate({ name: 'account', tab: 'wishlist' });
                setMobileMenuOpen(false);
              }}
              className="text-left px-3 py-2.5 rounded-md bg-slate-50 hover:bg-slate-100"
            >
              Wishlist
            </button>
            <button
              type="button"
              onClick={() => {
                if (!user) openAuthModal('login');
                else onNavigate({ name: 'account', tab: 'orders' });
                setMobileMenuOpen(false);
              }}
              className="text-left px-3 py-2.5 rounded-md bg-slate-50 hover:bg-slate-100"
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate({ name: 'admin', tab: 'overview' });
                setMobileMenuOpen(false);
              }}
              className="text-left px-3 py-2.5 rounded-md bg-slate-50 hover:bg-slate-100"
            >
              Admin Console
            </button>
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate({ name: 'account', tab: 'profile' });
                    setMobileMenuOpen(false);
                  }}
                  className="text-sm font-semibold text-[#2874F0]"
                >
                  {user.full_name || user.email}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="text-sm text-slate-600 font-medium"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  openAuthModal('login');
                  setMobileMenuOpen(false);
                }}
                className="w-full py-2.5 rounded-md bg-[#2874F0] text-white text-sm font-semibold"
              >
                Sign In / Register
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
