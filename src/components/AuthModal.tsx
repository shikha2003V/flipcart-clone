import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AuthModal() {
  const { authModalMode, openAuthModal, closeAuthModal, login, register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!authModalMode) return null;

  const isLogin = authModalMode === 'login';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register({ email, password, fullName, phone });
      }
      setEmail('');
      setPassword('');
      setFullName('');
      setPhone('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden grid grid-cols-1 md:grid-cols-5">
        {/* Left Flipkart Blue Brand Panel */}
        <div className="md:col-span-2 bg-[#2874F0] text-white p-8 flex flex-col justify-between">
          <div>
            <h2 id="auth-modal-title" className="font-display text-2xl font-bold mb-3">
              {isLogin ? 'Sign In' : 'Create Account'}
            </h2>
            <p className="text-sm text-blue-100 leading-relaxed">
              {isLogin
                ? 'Access your saved cart, wishlist, delivery addresses, and live order tracking.'
                : 'Register for persistent shopping cart, fast Cash on Delivery checkout, and order tracking.'}
            </p>
          </div>
          <p className="text-xs text-blue-200 mt-8">
            Secured with server-side scrypt password hashing and verified session tokens.
          </p>
        </div>

        {/* Right Form */}
        <div className="md:col-span-3 p-6 sm:p-8 relative">
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close authentication modal"
            className="absolute right-4 top-4 w-9 h-9 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            {error && (
              <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {error}
              </div>
            )}

            {!isLogin && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ananya Sharma"
                    className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#2874F0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Phone Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +91 9876543210"
                    className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#2874F0]"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#2874F0]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isLogin ? 'Enter your password' : 'Minimum 8 characters'}
                className="w-full h-10 px-3 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#2874F0]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-md bg-[#2874F0] hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting ? 'Please wait...' : isLogin ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 text-center text-sm text-slate-600">
            {isLogin ? (
              <>
                New to FlipKart?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    openAuthModal('register');
                  }}
                  className="text-[#2874F0] font-semibold hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    openAuthModal('login');
                  }}
                  className="text-[#2874F0] font-semibold hover:underline cursor-pointer"
                >
                  Sign in here
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
