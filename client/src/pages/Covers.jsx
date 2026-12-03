import { useEffect, useMemo, useState } from "react";
import { SlidersHorizontal, Smartphone } from "lucide-react";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import WhatsAppButton from "../components/WhatsAppButton.jsx";
import ProductCard from "../components/ProductCard.jsx";
import DealCard from "../components/DealCard.jsx";
import FilterBar, { ActiveFilters, DEFAULT_FILTERS, FilterDrawer, SORTS, applyFilters } from "../components/FilterBar.jsx";
import { Reveal, SkeletonCard, useFakeLoading } from "../components/Skeleton.jsx";
import { useDevice } from "../context/DeviceContext.jsx";
import { productsForDevice } from "../data/products.js";
import { toCard } from "../data/productCards.js";
import { TSHIRT_CATEGORY } from "../data/productCategories.js";
import useProducts from "../hooks/useProducts.js";
import { ErrorState } from "../components/SectionState.jsx";
import { deviceLabel } from "../data/phones.js";
import { useLanguage } from "../context/LanguageContext.jsx";

const BATCH = 20;

// /covers: covers for the selected phone (or all covers) with filters and sorting
export default function Covers() {
  const { t } = useLanguage();
  const { device, clearDevice, openSelector } = useDevice();
  const { products: raw, loading: fetching, error, reload } = useProducts();
  const allProducts = useMemo(() => raw.filter((p) => p.category !== TSHIRT_CATEGORY).map(toCard), [raw]);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sort, setSort] = useState("popular");
  const [drawer, setDrawer] = useState(false);
  const [visible, setVisible] = useState(BATCH); // cards rendered; the button adds the next batch

  const products = useMemo(
    () => applyFilters(productsForDevice(device, allProducts), filters, sort),
    [device, filters, sort, allProducts]
  );
  // Skeleton cards on first load and whenever the device, filters or sort change
  const loading = useFakeLoading([device, filters, sort]) || fetching;
  const clearFilters = () => setFilters(DEFAULT_FILTERS);
  useEffect(() => setVisible(BATCH), [device, filters, sort]);

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="text-2xl font-bold text-maroon md:text-3xl">
          {device ? t("Covers for {device}", { device: deviceLabel(device) }) : t("All Covers")}
        </h1>

        {/* Device chip */}
        {device && (
          <div className="mt-3 inline-flex flex-wrap items-center gap-3 rounded-full bg-gray-100 py-1.5 pl-4 pr-2 text-sm">
            <span className="flex items-center gap-2 font-medium">
              <Smartphone size={16} /> {deviceLabel(device)}
            </span>
            <button onClick={openSelector} className="rounded-full bg-[#4A0E1E] px-3 py-1 text-xs font-medium text-white">
              {t("Change")}
            </button>
            <button onClick={clearDevice} className="rounded-full border border-gray-300 px-3 py-1 text-xs font-medium">
              {t("Clear")}
            </button>
          </div>
        )}

        <div className="mt-6 flex gap-8">
          {/* Desktop sidebar */}
          <aside className="hidden w-60 shrink-0 lg:block">
            <FilterBar filters={filters} onChange={setFilters} />
          </aside>

          <div className="min-w-0 flex-1">
            {/* Toolbar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-gray-600" aria-live="polite">
                {loading ? t("Loading...") : `${products.length} ${products.length === 1 ? t("cover") : t("covers")}`}
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setDrawer(true)}
                  className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium lg:hidden"
                >
                  <SlidersHorizontal size={16} /> {t("Filters")}
                </button>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label={t("Sort by")}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]/40"
                >
                  {SORTS.map(([value, label]) => (
                    <option key={value} value={value}>{t(label)}</option>
                  ))}
                </select>
              </div>
            </div>

            <ActiveFilters filters={filters} onChange={setFilters} onClear={clearFilters} />

            {error ? (
              <ErrorState onRetry={reload} />
            ) : loading ? (
              <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }, (_, i) => <SkeletonCard key={i} />)}
              </div>
            ) : products.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-xl font-semibold text-maroon">{t("No covers found")}</p>
                <p className="mt-1 text-sm text-gray-500">{t("Try changing or removing some filters.")}</p>
                <button onClick={clearFilters} className="mt-4 rounded-lg bg-[#E8731A] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
                  {t("Clear filters")}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
                {products.slice(0, visible).map((p) => (
                  <Reveal key={p.id}>{p.designs ? <DealCard product={p} /> : <ProductCard product={p} />}</Reveal>
                ))}
              </div>
            )}
            {!error && !loading && products.length > visible && (
              <div className="mt-6 text-center">
                <button
                  onClick={() => setVisible((v) => v + BATCH)}
                  className="rounded-lg border-2 border-[#4A0E1E] px-6 py-2.5 text-sm font-semibold text-[#4A0E1E] transition hover:bg-[#4A0E1E] hover:text-white"
                >
                  {t("View all")}
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />
      <WhatsAppButton />
      {drawer && (
        <FilterDrawer filters={filters} onChange={setFilters} onClear={clearFilters} onClose={() => setDrawer(false)} count={products.length} />
      )}
    </>
  );
}
