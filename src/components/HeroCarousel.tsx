import { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { PageView } from '../types/store';

interface HeroSlide {
  id: string;
  kicker: string;
  headline: string;
  subcopy: string;
  ctaLabel: string;
  image: string;
  target: PageView;
}

const SLIDES: HeroSlide[] = [
  {
    id: 'electronics',
    kicker: 'Flagship Technology',
    headline: 'Precision audio, computing, and mobile hardware',
    subcopy: 'Direct-to-door delivery with verified stock availability and transparent pricing.',
    ctaLabel: 'Browse Catalog',
    image: '/src/assets/images/banner_flagship_electronics_1796132885762.jpg',
    target: { name: 'catalog' },
  },
  {
    id: 'fashion',
    kicker: 'Seasonal Apparel',
    headline: 'Tailored wardrobe essentials and leather goods',
    subcopy: 'Curated collections added directly by store administrators with instant savings.',
    ctaLabel: 'Explore Deals',
    image: '/src/assets/images/banner_modern_fashion_1796132887351.jpg',
    target: { name: 'catalog', filter: 'deals' },
  },
  {
    id: 'home',
    kicker: 'Home & Kitchen',
    headline: 'Architectural appliances for modern living spaces',
    subcopy: 'Free delivery on orders above ₹499 and seamless Cash on Delivery checkout.',
    ctaLabel: 'Shop Featured',
    image: '/src/assets/images/banner_home_appliances_1796132887506.jpg',
    target: { name: 'catalog', filter: 'featured' },
  },
  {
    id: 'accessories',
    kicker: 'Smart Accessories',
    headline: 'Compact peripherals built for everyday craft',
    subcopy: 'Save items to your persistent wishlist and track every shipment step-by-step.',
    ctaLabel: 'View Bestsellers',
    image: '/src/assets/images/banner_audio_accessories_1796132887710.jpg',
    target: { name: 'catalog', filter: 'bestseller' },
  },
];

export function HeroCarousel({ onNavigate }: { onNavigate: (view: PageView) => void }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const current = SLIDES[index];

  return (
    <section aria-label="Promotional campaign banner" className="relative overflow-hidden rounded-xl bg-slate-900 border border-slate-200/80">
      <div className="relative aspect-[16/9] sm:aspect-[21/9] max-h-[440px] w-full">
        <img
          src={current.image}
          alt={current.headline}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/55 to-slate-950/15" />

        <div className="relative z-10 h-full flex flex-col justify-center px-6 sm:px-12 lg:px-16 max-w-2xl text-white">
          <p className="text-xs sm:text-sm font-medium text-blue-200 tracking-wide mb-2">
            {current.kicker}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl lg:text-[42px] font-bold leading-tight text-balance mb-3">
            {current.headline}
          </h1>
          <p className="text-sm sm:text-base text-slate-200 max-w-lg mb-6 leading-relaxed">
            {current.subcopy}
          </p>
          <div>
            <button
              type="button"
              onClick={() => onNavigate(current.target)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#2874F0] hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer shadow-sm"
            >
              <span>{current.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Carousel Controls */}
        <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
            aria-label="Previous campaign slide"
            className="w-9 h-9 rounded-md bg-white/90 hover:bg-white text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % SLIDES.length)}
            aria-label="Next campaign slide"
            className="w-9 h-9 rounded-md bg-white/90 hover:bg-white text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Slide Indicators */}
        <div className="absolute bottom-5 left-6 sm:left-12 lg:left-16 z-10 flex items-center gap-2">
          {SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setIndex(idx)}
              aria-label={`View slide ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === index ? 'w-7 bg-white' : 'w-2.5 bg-white/45 hover:bg-white/75'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
