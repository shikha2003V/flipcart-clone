import React, { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, MapPin, Plus, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { apiRequest } from '../lib/api';
import { formatINR } from '../lib/currency';
import type { Address, Order, PageView } from '../types/store';
import { SafeImage } from './SafeImage';

interface CheckoutViewProps {
  onNavigate: (view: PageView) => void;
  onOrderCompleted: (order: Order) => void;
}

export function CheckoutView({ onNavigate, onOrderCompleted }: CheckoutViewProps) {
  const { user, openAuthModal } = useAuth();
  const { cart, refreshCart, showToast } = useCart();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | 'new'>('new');
  const [loadingAddresses, setLoadingAddresses] = useState(true);

  const [recipientName, setRecipientName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [addressType, setAddressType] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [saveAddress, setSaveAddress] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoadingAddresses(true);
    apiRequest<{ addresses: Address[] }>('/api/accounts/addresses')
      .then((res) => {
        setAddresses(res.addresses);
        if (res.addresses.length > 0) {
          const def = res.addresses.find((a) => a.is_default === 1) ?? res.addresses[0];
          setSelectedAddressId(def.id);
        } else {
          setSelectedAddressId('new');
        }
      })
      .catch(() => setAddresses([]))
      .finally(() => setLoadingAddresses(false));
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-10 space-y-4">
          <h1 className="font-display text-xl font-bold text-slate-900">Sign in to Checkout</h1>
          <p className="text-sm text-slate-600">
            Please sign in or register to select a delivery address and place your order.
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

  if (cart.items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-10 space-y-4">
          <h1 className="font-display text-xl font-bold text-slate-900">
            Your shopping cart is empty
          </h1>
          <p className="text-sm text-slate-600">
            Add products to your cart before proceeding to checkout.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'catalog' })}
            className="px-6 py-2.5 rounded-md bg-[#2874F0] text-white text-sm font-semibold cursor-pointer"
          >
            Browse Catalog
          </button>
        </div>
      </div>
    );
  }

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload =
        selectedAddressId === 'new'
          ? {
              paymentMethod: 'COD',
              saveAddress,
              address: {
                recipientName,
                phone,
                addressLine1,
                addressLine2,
                city,
                state,
                postalCode,
                addressType,
              },
            }
          : {
              paymentMethod: 'COD',
              addressId: selectedAddressId,
            };

      const res = await apiRequest<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      await refreshCart();
      showToast(`Order ${res.order.order_number} placed!`);
      onOrderCompleted(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="font-display text-2xl font-bold text-slate-900 mb-6">Secure Checkout</h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Delivery Address & COD */}
        <div className="lg:col-span-8 space-y-6">
          {error && (
            <div className="p-4 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          {/* Step 1: Delivery Address */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#2874F0]" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  01. Delivery Address
                </h2>
              </div>
              {addresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedAddressId('new')}
                  className="text-xs font-semibold text-[#2874F0] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New Address</span>
                </button>
              )}
            </div>

            {loadingAddresses ? (
              <p className="text-sm text-slate-500">Loading saved addresses...</p>
            ) : (
              <div className="space-y-3">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`flex items-start gap-3 p-4 rounded-md border cursor-pointer transition-colors ${
                      selectedAddressId === addr.id
                        ? 'border-[#2874F0] bg-blue-50/40'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliveryAddress"
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                      className="mt-1 text-[#2874F0]"
                    />
                    <div className="text-sm flex-1">
                      <div className="flex items-center gap-2 font-semibold text-slate-900">
                        <span>{addr.recipient_name}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-xs font-medium text-slate-500">{addr.address_type}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-xs font-medium text-slate-600 tabular-nums">{addr.phone}</span>
                      </div>
                      <p className="text-slate-600 mt-1">
                        {addr.address_line1}
                        {addr.address_line2 ? `, ${addr.address_line2}` : ''}, {addr.city},{' '}
                        {addr.state} — {addr.postal_code}
                      </p>
                    </div>
                  </label>
                ))}

                {selectedAddressId === 'new' && (
                  <div className="p-4 rounded-md border border-slate-200 bg-slate-50/60 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Recipient Full Name
                        </label>
                        <input
                          type="text"
                          required
                          value={recipientName}
                          onChange={(e) => setRecipientName(e.target.value)}
                          className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm focus:outline-none focus:border-[#2874F0]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Mobile Number
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 9876543210"
                          className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm focus:outline-none focus:border-[#2874F0]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Address Line 1 (House / Flat / Street)
                      </label>
                      <input
                        type="text"
                        required
                        value={addressLine1}
                        onChange={(e) => setAddressLine1(e.target.value)}
                        className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm focus:outline-none focus:border-[#2874F0]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Address Line 2 / Landmark (Optional)
                      </label>
                      <input
                        type="text"
                        value={addressLine2}
                        onChange={(e) => setAddressLine2(e.target.value)}
                        className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm focus:outline-none focus:border-[#2874F0]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          City
                        </label>
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm focus:outline-none focus:border-[#2874F0]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          State
                        </label>
                        <input
                          type="text"
                          required
                          value={state}
                          onChange={(e) => setState(e.target.value)}
                          className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm focus:outline-none focus:border-[#2874F0]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          PIN / Postal Code
                        </label>
                        <input
                          type="text"
                          required
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          className="w-full h-10 px-3 rounded-md border border-slate-300 bg-white text-sm tabular-nums focus:outline-none focus:border-[#2874F0]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                      <div className="flex items-center gap-4 text-xs">
                        {(['Home', 'Work', 'Other'] as const).map((t) => (
                          <label key={t} className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="radio"
                              name="addrType"
                              checked={addressType === t}
                              onChange={() => setAddressType(t)}
                            />
                            <span>{t}</span>
                          </label>
                        ))}
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveAddress}
                          onChange={(e) => setSaveAddress(e.target.checked)}
                        />
                        <span>Save address to my profile</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Step 2: Order Items Preview */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
              02. Order Summary ({cart.summary.itemCount} items)
            </h2>
            <div className="divide-y divide-slate-100">
              {cart.items.map((item) => (
                <div key={item.item_id} className="py-3 flex items-center gap-4">
                  <div className="w-16 h-16 rounded-md overflow-hidden border border-slate-200 bg-slate-50 shrink-0">
                    <SafeImage
                      src={item.primary_image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      Qty: {item.quantity} · {formatINR(item.selling_price)} each
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-sm font-bold text-slate-900">{formatINR(item.line_total)}</p>
                    {item.line_mrp > item.line_total && (
                      <p className="text-xs text-slate-400 line-through">
                        {formatINR(item.line_mrp)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Step 3: Payment Option */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Banknote className="w-5 h-5 text-[#2874F0]" />
              <h2 className="font-display text-base font-bold text-slate-900">
                03. Payment Method
              </h2>
            </div>
            <label className="flex items-start gap-3 p-4 rounded-md border border-[#2874F0] bg-blue-50/40">
              <input type="radio" checked readOnly className="mt-1" />
              <div>
                <p className="text-sm font-semibold text-slate-900">Cash on Delivery (COD)</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Pay {formatINR(cart.summary.totalPayable)} in cash or UPI upon delivery. Inventory is
                  reserved immediately upon confirmation.
                </p>
              </div>
            </label>
          </section>
        </div>

        {/* Right Column: Price Breakdown */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            Price Details
          </h2>

          <div className="space-y-2.5 text-sm text-slate-600">
            <div className="flex justify-between">
              <span>Price ({cart.summary.itemCount} items)</span>
              <span className="tabular-nums">{formatINR(cart.summary.subtotalMrp)}</span>
            </div>
            <div className="flex justify-between text-emerald-700 font-medium">
              <span>Discount</span>
              <span className="tabular-nums">- {formatINR(cart.summary.totalDiscount)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Charges</span>
              <span className="tabular-nums">
                {cart.summary.deliveryFee === 0 ? 'FREE' : formatINR(cart.summary.deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900 pt-3 border-t border-slate-200">
              <span>Total Payable</span>
              <span className="tabular-nums">{formatINR(cart.summary.totalPayable)}</span>
            </div>
          </div>

          {cart.summary.totalDiscount > 0 && (
            <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
              You will save {formatINR(cart.summary.totalDiscount)} on this order.
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 rounded-md bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-slate-950 text-sm font-bold transition-colors cursor-pointer"
          >
            {submitting ? 'Confirming Order...' : 'Place Order (Cash on Delivery)'}
          </button>

          <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
            <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Final prices and stock are verified on the server during checkout.</span>
          </div>
        </aside>
      </form>
    </div>
  );
}

export function OrderConfirmationView({
  order,
  onNavigate,
}: {
  order: Order;
  onNavigate: (view: PageView) => void;
}) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4 border-b border-slate-100 pb-6">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-semibold text-emerald-700">Order Placed Successfully</p>
            <h1 className="font-display text-2xl font-bold text-slate-900 mt-0.5">
              Order #{order.order_number}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Status: <span className="font-semibold text-slate-900">{order.status}</span> · Payment:{' '}
              Cash on Delivery ({formatINR(order.total_payable)})
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="p-4 rounded-md bg-slate-50 border border-slate-200/70">
            <h2 className="font-semibold text-slate-900 mb-1">Delivery Address</h2>
            <p className="text-slate-700 font-medium">{order.address.recipient_name}</p>
            <p className="text-slate-600 text-xs mt-1">
              {order.address.address_line1}
              {order.address.address_line2 ? `, ${order.address.address_line2}` : ''},{' '}
              {order.address.city}, {order.address.state} — {order.address.postal_code}
            </p>
            <p className="text-slate-600 text-xs mt-1 tabular-nums">Phone: {order.address.phone}</p>
          </div>

          <div className="p-4 rounded-md bg-slate-50 border border-slate-200/70 space-y-1 text-xs">
            <h2 className="font-semibold text-slate-900 text-sm mb-1">Payment Summary</h2>
            <div className="flex justify-between text-slate-600">
              <span>MRP Total</span>
              <span className="tabular-nums">{formatINR(order.subtotal_mrp)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Discount</span>
              <span className="tabular-nums">- {formatINR(order.total_discount)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery</span>
              <span className="tabular-nums">
                {order.delivery_fee === 0 ? 'FREE' : formatINR(order.delivery_fee)}
              </span>
            </div>
            <div className="flex justify-between font-bold text-slate-900 text-sm pt-1 border-t border-slate-200">
              <span>Total Payable (COD)</span>
              <span className="tabular-nums">{formatINR(order.total_payable)}</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="font-display text-sm font-bold text-slate-900">Items Ordered</h2>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
            {order.items.map((item) => (
              <div key={item.id} className="p-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{item.product_name_snapshot}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Qty: {item.quantity} × {formatINR(item.unit_selling_price)}
                  </p>
                </div>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatINR(item.line_total)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'account', tab: 'orders' })}
            className="px-5 py-2.5 rounded-md bg-[#2874F0] text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
          >
            Track Order History
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'catalog' })}
            className="px-5 py-2.5 rounded-md border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
}
