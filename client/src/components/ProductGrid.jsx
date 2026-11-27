import { Link } from "react-router-dom";
import ProductCard from "./ProductCard.jsx";
import { EmptyState, ErrorState } from "./SectionState.jsx";
import { Reveal, SkeletonCard } from "./Skeleton.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";

// Static grid (no scroll): 2 columns on mobile, 4 on desktop.
// Pass CardComponent to render a different card type (e.g. DealCard).
// loading / error / onRetry come from the page that fetched the products.
export default function ProductGrid({ title, products, CardComponent = ProductCard, loading = false, error = null, onRetry, limit, viewAllTo, count }) {
  const { t } = useLanguage();
  // With a limit, only the first `limit` cards show and a "View all" button appears if there are more
  const more = limit && viewAllTo && products.length > limit;
  const shown = limit ? products.slice(0, limit) : products;
  return (
    <Reveal className="mx-auto max-w-7xl px-4 py-8">
      <h2 className="mb-6 text-2xl font-bold text-maroon md:text-3xl">{t(title)}{!loading && !error && <span className="ml-2 text-base font-medium text-gray-500" aria-label={t("Product count")}>({count ?? products.length})</span>}</h2>
      {error ? (
        <ErrorState onRetry={onRetry} />
      ) : loading ? (
        <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <SkeletonCard key={i} wide={CardComponent !== ProductCard} />)}
        </div>
      ) : products.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
          {shown.map((p) => <CardComponent key={p.id} product={p} />)}
        </div>
      )}
      {more && !loading && !error && (
        <div className="mt-6 text-center">
          <Link
            to={viewAllTo}
            className="inline-block rounded-lg border-2 border-[#4A0E1E] px-6 py-2.5 text-sm font-semibold text-[#4A0E1E] transition hover:bg-[#4A0E1E] hover:text-white"
          >
            {t("View all")}
          </Link>
        </div>
      )}
    </Reveal>
  );
}
