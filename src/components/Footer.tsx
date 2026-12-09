import type { Category, PageView } from '../types/store';

interface FooterProps {
  categories: Category[];
  onNavigate: (view: PageView) => void;
}

export function Footer({ categories, onNavigate }: FooterProps) {
  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-sm">
        <div className="space-y-3">
          <span className="font-display text-lg font-extrabold text-white">FlipKart</span>
          <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
            Direct commercial e-commerce storefront with real-time stock tracking, saved
            wishlists, persistent carts, and Cash on Delivery checkout.
          </p>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-white">Shop</h3>
          <ul className="space-y-2 text-xs text-slate-400">
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'catalog' })}
                className="hover:text-white cursor-pointer"
              >
                All Products
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'catalog', filter: 'featured' })}
                className="hover:text-white cursor-pointer"
              >
                Featured Collection
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'catalog', filter: 'deals' })}
                className="hover:text-white cursor-pointer"
              >
                Discount Offers
              </button>
            </li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-white">Departments</h3>
          <ul className="space-y-2 text-xs text-slate-400">
            {categories.length === 0 ? (
              <li className="text-slate-500">Categories managed by store admin</li>
            ) : (
              categories.slice(0, 5).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'catalog', category: cat.slug })}
                    className="hover:text-white cursor-pointer"
                  >
                    {cat.name}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-white">Customer Support</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Support Desk: support@flipkart-commerce.example
            <br />
            Hours: Mon–Sat, 9:00 AM – 7:00 PM IST
            <br />
            Payment: Cash on Delivery (COD)
          </p>
        </div>
      </div>

      <div className="border-t border-slate-800 py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} FlipKart Commerce. All rights reserved.</span>
          <span>Free shipping on orders ₹499+</span>
        </div>
      </div>
    </footer>
  );
}
