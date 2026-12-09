import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Heart,
  MapPin,
  Package,
  Plus,
  Trash2,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatINR } from '../lib/currency';
import type { Address, Order, OrderStatus, PageView } from '../types/store';
import { ProductCard } from './ProductCard';

interface AccountViewProps {
  activeTab: 'profile' | 'addresses' | 'wishlist' | 'orders';
  onNavigate: (view: PageView) => void;
}

const ORDER_STEPS: OrderStatus[] = ['Pending', 'Confirmed', 'Shipped', 'Delivered'];

export function AccountView({ activeTab, onNavigate }: AccountViewProps) {
  const { user, openAuthModal, updateProfile } = useAuth();
  const { wishlist, showToast } = useCart();

  // Profile form state
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [gender, setGender] = useState(user?.gender || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Addresses state
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrForm, setAddrForm] = useState({
    recipientName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    addressType: 'Home' as 'Home' | 'Work' | 'Other',
    isDefault: false,
  });

  // Orders state
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setPhone(user.phone || '');
      setGender(user.gender || '');
    }
  }, [user]);

  const loadAddresses = async () => {
    if (!user) return;
    try {
      const res = await apiRequest<{ addresses: Address[] }>('/api/accounts/addresses');
      setAddresses(res.addresses);
    } catch {
      setAddresses([]);
    }
  };

  const loadOrders = async () => {
    if (!user) return;
    setLoadingOrders(true);
    try {
      const res = await apiRequest<{ orders: Order[] }>('/api/orders');
      setOrders(res.orders);
    } catch {
      setOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    if (activeTab === 'addresses') loadAddresses();
    if (activeTab === 'orders') loadOrders();
  }, [user, activeTab]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-10 space-y-4">
          <h1 className="font-display text-xl font-bold text-slate-900">Sign in to your account</h1>
          <p className="text-sm text-slate-600">
            View your saved wishlist, manage delivery addresses, and track orders.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="px-6 py-2.5 rounded-md bg-[#2874F0] text-white text-sm font-semibold cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({ fullName, phone, gender });
      showToast('Profile updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/accounts/addresses', {
        method: 'POST',
        body: JSON.stringify(addrForm),
      });
      setShowAddAddress(false);
      setAddrForm({
        recipientName: '',
        phone: '',
        addressLine1: '',
        addressLine2: '',
        city: '',
        state: '',
        postalCode: '',
        addressType: 'Home',
        isDefault: false,
      });
      await loadAddresses();
      showToast('Address saved');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save address.');
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      await apiRequest(`/api/accounts/addresses/${id}`, { method: 'DELETE' });
      await loadAddresses();
      showToast('Address removed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to remove address.');
    }
  };

  const handleSetDefaultAddress = async (addr: Address) => {
    try {
      await apiRequest(`/api/accounts/addresses/${addr.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          recipientName: addr.recipient_name,
          phone: addr.phone,
          addressLine1: addr.address_line1,
          addressLine2: addr.address_line2,
          city: addr.city,
          state: addr.state,
          postalCode: addr.postal_code,
          addressType: addr.address_type,
          isDefault: true,
        }),
      });
      await loadAddresses();
      showToast('Default address updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update address.');
    }
  };

  const handleCancelOrder = async (orderId: number) => {
    try {
      await apiRequest(`/api/orders/${orderId}/cancel`, { method: 'POST' });
      await loadOrders();
      showToast('Order cancelled and stock restored');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel order.');
    }
  };

  const tabs: Array<{ id: 'profile' | 'addresses' | 'wishlist' | 'orders'; label: string; icon: React.ReactNode }> = [
    { id: 'profile', label: 'Profile', icon: <UserIcon className="w-4 h-4" /> },
    { id: 'addresses', label: 'Addresses', icon: <MapPin className="w-4 h-4" /> },
    { id: 'wishlist', label: `Wishlist (${wishlist.length})`, icon: <Heart className="w-4 h-4" /> },
    { id: 'orders', label: 'My Orders', icon: <Package className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <p className="text-xs text-slate-500">Signed in as</p>
            <p className="font-display font-bold text-slate-900 truncate mt-0.5">
              {user.full_name || user.email}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <nav className="p-2 space-y-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onNavigate({ name: 'account', tab: t.id })}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-blue-50 text-[#2874F0] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Panel */}
        <div className="lg:col-span-9">
          {activeTab === 'profile' && (
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <h1 className="font-display text-xl font-bold text-slate-900 border-b border-slate-100 pb-3">
                Personal Information
              </h1>
              <form onSubmit={handleSaveProfile} className="space-y-4 max-w-lg">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={user.email}
                    disabled
                    className="w-full h-10 px-3 rounded-md border border-slate-200 bg-slate-50 text-slate-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#2874F0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#2874F0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#2874F0]"
                  >
                    <option value="">Not specified</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2.5 rounded-md bg-[#2874F0] hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
                >
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </section>
          )}

          {activeTab === 'addresses' && (
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h1 className="font-display text-xl font-bold text-slate-900">
                  Manage Delivery Addresses
                </h1>
                <button
                  type="button"
                  onClick={() => setShowAddAddress((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#2874F0] text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{showAddAddress ? 'Cancel' : 'Add New Address'}</span>
                </button>
              </div>

              {showAddAddress && (
                <form
                  onSubmit={handleCreateAddress}
                  className="p-4 rounded-md border border-slate-200 bg-slate-50 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Recipient full name"
                      value={addrForm.recipientName}
                      onChange={(e) => setAddrForm({ ...addrForm, recipientName: e.target.value })}
                      className="h-10 px-3 rounded-md border border-slate-300 bg-white text-sm"
                    />
                    <input
                      type="tel"
                      required
                      placeholder="Phone number"
                      value={addrForm.phone}
                      onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                      className="h-10 px-3 rounded-md border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Address Line 1"
                    value={addrForm.addressLine1}
                    onChange={(e) => setAddrForm({ ...addrForm, addressLine1: e.target.value })}
                    className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Address Line 2 / Landmark (optional)"
                    value={addrForm.addressLine2}
                    onChange={(e) => setAddrForm({ ...addrForm, addressLine2: e.target.value })}
                    className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="City"
                      value={addrForm.city}
                      onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                      className="h-10 px-3 rounded-md border border-slate-300 bg-white text-sm"
                    />
                    <input
                      type="text"
                      required
                      placeholder="State"
                      value={addrForm.state}
                      onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                      className="h-10 px-3 rounded-md border border-slate-300 bg-white text-sm"
                    />
                    <input
                      type="text"
                      required
                      placeholder="PIN / Postal Code"
                      value={addrForm.postalCode}
                      onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })}
                      className="h-10 px-3 rounded-md border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-4 text-xs">
                      {(['Home', 'Work', 'Other'] as const).map((t) => (
                        <label key={t} className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="radio"
                            name="newAddrType"
                            checked={addrForm.addressType === t}
                            onChange={() => setAddrForm({ ...addrForm, addressType: t })}
                          />
                          <span>{t}</span>
                        </label>
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-md bg-[#2874F0] text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                    >
                      Save Address
                    </button>
                  </div>
                </form>
              )}

              {addresses.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  No delivery addresses saved yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="p-4 rounded-md border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="text-sm">
                        <div className="flex items-center gap-2 font-semibold text-slate-900">
                          <span>{addr.recipient_name}</span>
                          <span className="text-slate-300">·</span>
                          <span className="text-xs font-medium text-slate-500">
                            {addr.address_type}
                          </span>
                          {addr.is_default === 1 && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="text-xs font-semibold text-emerald-700">
                                Default
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-slate-600 mt-1">
                          {addr.address_line1}
                          {addr.address_line2 ? `, ${addr.address_line2}` : ''}, {addr.city},{' '}
                          {addr.state} — {addr.postal_code}
                        </p>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          Phone: {addr.phone}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {addr.is_default !== 1 && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultAddress(addr)}
                            className="text-xs font-semibold text-[#2874F0] hover:underline cursor-pointer"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="text-xs font-medium text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'wishlist' && (
            <section className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-lg px-6 py-4">
                <h1 className="font-display text-xl font-bold text-slate-900">
                  Saved Wishlist ({wishlist.length})
                </h1>
              </div>

              {wishlist.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
                  <Heart className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <h2 className="font-display text-base font-bold text-slate-900 mb-1">
                    Your wishlist is empty
                  </h2>
                  <p className="text-sm text-slate-500 mb-4">
                    Save items you want to track or purchase later.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'catalog' })}
                    className="px-5 py-2 rounded-md bg-[#2874F0] text-white text-sm font-semibold cursor-pointer"
                  >
                    Explore Catalog
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                  {wishlist.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={(productId) => onNavigate({ name: 'product', productId })}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'orders' && (
            <section className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-lg px-6 py-4">
                <h1 className="font-display text-xl font-bold text-slate-900">
                  Order History &amp; Status Tracking
                </h1>
              </div>

              {loadingOrders ? (
                <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
                  Loading orders...
                </div>
              ) : orders.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
                  <Package className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <h2 className="font-display text-base font-bold text-slate-900 mb-1">
                    No orders placed yet
                  </h2>
                  <p className="text-sm text-slate-500 mb-4">
                    Once you place an order, you can track its fulfillment status here.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'catalog' })}
                    className="px-5 py-2 rounded-md bg-[#2874F0] text-white text-sm font-semibold cursor-pointer"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => {
                    const currentStepIdx = ORDER_STEPS.indexOf(order.status);
                    const isCancelled = order.status === 'Cancelled';
                    const canCancel = ['Pending', 'Confirmed'].includes(order.status);

                    return (
                      <article
                        key={order.id}
                        className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                          <div>
                            <div className="flex items-center gap-2 text-sm">
                              <span className="font-mono font-bold text-slate-900">
                                {order.order_number}
                              </span>
                              <span className="text-slate-300">·</span>
                              <span className="text-xs text-slate-500">
                                Placed {formatDate(order.created_at)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                              Deliver to: {order.address.recipient_name}, {order.address.city} (
                              {order.payment_method})
                            </p>
                          </div>

                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <p className="text-xs text-slate-500">Total Payable</p>
                              <p className="text-base font-bold text-slate-900 tabular-nums">
                                {formatINR(order.total_payable)}
                              </p>
                            </div>
                            {canCancel && (
                              <button
                                type="button"
                                onClick={() => handleCancelOrder(order.id)}
                                className="px-3 py-1.5 rounded-md border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                              >
                                Cancel Order
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Order Status Tracker */}
                        {isCancelled ? (
                          <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
                            <XCircle className="w-4 h-4" />
                            <span>Order Cancelled — Inventory has been restored to stock.</span>
                          </div>
                        ) : (
                          <div className="grid grid-cols-4 gap-2 py-2">
                            {ORDER_STEPS.map((step, idx) => {
                              const done = idx <= currentStepIdx;
                              return (
                                <div key={step} className="space-y-1.5">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      done ? 'bg-[#2874F0]' : 'bg-slate-200'
                                    }`}
                                  />
                                  <div className="flex items-center gap-1 text-xs">
                                    {done && (
                                      <CheckCircle2 className="w-3.5 h-3.5 text-[#2874F0] shrink-0" />
                                    )}
                                    <span
                                      className={
                                        done ? 'font-semibold text-slate-900' : 'text-slate-400'
                                      }
                                    >
                                      {step}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Order Items */}
                        <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
                          {order.items.map((item) => (
                            <div
                              key={item.id}
                              className="py-2.5 flex items-center justify-between gap-4 text-sm"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-slate-900 truncate">
                                  {item.product_name_snapshot}
                                </p>
                                <p className="text-xs text-slate-500 tabular-nums">
                                  Qty: {item.quantity} × {formatINR(item.unit_selling_price)}
                                </p>
                              </div>
                              <span className="font-semibold text-slate-900 tabular-nums">
                                {formatINR(item.line_total)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
