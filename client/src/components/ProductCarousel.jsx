import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ProductCard from "./ProductCard.jsx";
import { EmptyState, ErrorState } from "./SectionState.jsx";
import { Reveal, SkeletonCard } from "./Skeleton.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";

// Horizontal carousel using CSS scroll-snap (swipe/trackpad work natively)
// loading / error / onRetry come from the page that fetched the products.
// limit = how many cards are rendered (the title still shows the real total)
export default function ProductCarousel({ title, products, loading = false, error = null, onRetry, count, limit }) {
  const { t } = useLanguage();
  const rowRef = useRef(null);

  // Scroll by ~one viewport of the row
  const scroll = (dir) => {
    const el = rowRef.current;
    el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: "smooth" });
  };

  const total = count ?? products.length;
  const shown = limit ? products.slice(0, limit) : products;

  const arrow =
    "absolute top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-white p-2 shadow-lg ring-1 ring-gray-200 hover:bg-gold sm:block";

  return (
    <Reveal className="mx-auto max-w-7xl px-4 py-8">
      <h2 className="mb-6 text-2xl font-bold text-maroon md:text-3xl">{t(title)}{!loading && !error && <span className="ml-2 text-base font-medium text-gray-500" aria-label={t("Product count")}>({total})</span>}</h2>
      {error ? (
        <ErrorState onRetry={onRetry} />
      ) : !loading && products.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="relative">
          <button aria-label={t("Scroll left")} onClick={() => scroll(-1)} className={`${arrow} -left-3`}>
            <ChevronLeft size={20} />
          </button>
          <div
            ref={rowRef}
            className="scrollbar-hide flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-1 py-3"
          >
            {(loading ? Array.from({ length: 4 }, (_, i) => ({ id: i })) : shown).map((p) => (
              // 2 cards on mobile, 3 on tablet, 4 on desktop
              <div
                key={p.id}
                className="flex shrink-0 basis-[calc(50%-8px)] snap-start [&>*]:w-full md:basis-[calc(33.333%-11px)] lg:basis-[calc(25%-12px)]"
              >
                {loading ? <SkeletonCard /> : <ProductCard product={p} />}
              </div>
            ))}
          </div>
          <button aria-label={t("Scroll right")} onClick={() => scroll(1)} className={`${arrow} -right-3`}>
            <ChevronRight size={20} />
          </button>
        </div>
      )}
    </Reveal>
  );
}
