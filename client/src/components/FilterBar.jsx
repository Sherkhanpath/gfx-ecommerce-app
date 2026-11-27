import { X } from "lucide-react";
import useDialog from "../hooks/useDialog.js";
import { useLanguage } from "../context/LanguageContext.jsx";

export const PRICE_MIN = 400;
export const PRICE_MAX = 800;
export const DISCOUNTS = [50, 60, 70];
export const DEFAULT_FILTERS = { minPrice: PRICE_MIN, maxPrice: PRICE_MAX, minDiscount: 0 };

export const SORTS = [
  ["popular", "Popular"],
  ["price-asc", "Price: Low to High"],
  ["price-desc", "Price: High to Low"],
  ["discount", "Biggest Discount"],
  ["newest", "Newest"],
];

// Applies filters, then sorting, to a product list
export function applyFilters(list, f, sort) {
  const out = list.filter(
    (p) =>
      p.price >= f.minPrice &&
      p.price <= f.maxPrice &&
      p.discount >= f.minDiscount
  );
  const by = {
    popular: (a, b) => b.reviews - a.reviews,
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    discount: (a, b) => b.discount - a.discount,
    newest: (a, b) => b.order - a.order,
  }[sort];
  return out.sort(by);
}

export const isDefault = (f) =>
  f.minPrice === PRICE_MIN && f.maxPrice === PRICE_MAX && !f.minDiscount;

const group = "border-b border-gray-200 py-4";
const title = "mb-2 text-sm font-bold text-maroon";

// Filter controls (used in the desktop sidebar and the mobile drawer)
export default function FilterBar({ filters, onChange }) {
  const { t } = useLanguage();
  return (
    <div>
      <div className={group}>
        <h3 className={title}>
          {t("Price")}: Rs. {filters.minPrice} - Rs. {filters.maxPrice}
        </h3>
        <label className="text-xs text-gray-500">{t("Min")}</label>
        <input
          type="range"
          min={PRICE_MIN}
          max={PRICE_MAX}
          step={50}
          value={filters.minPrice}
          aria-label={t("Minimum price")}
          onChange={(e) => onChange({ ...filters, minPrice: Math.min(Number(e.target.value), filters.maxPrice) })}
          className="w-full accent-[#E8731A]"
        />
        <label className="text-xs text-gray-500">{t("Max")}</label>
        <input
          type="range"
          min={PRICE_MIN}
          max={PRICE_MAX}
          step={50}
          value={filters.maxPrice}
          aria-label={t("Maximum price")}
          onChange={(e) => onChange({ ...filters, maxPrice: Math.max(Number(e.target.value), filters.minPrice) })}
          className="w-full accent-[#E8731A]"
        />
      </div>

      <div className="py-4">
        <h3 className={title}>{t("Minimum discount")}</h3>
        <div className="space-y-1.5">
          {DISCOUNTS.map((d) => (
            <label key={d} className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name="discount"
                checked={filters.minDiscount === d}
                onChange={() => onChange({ ...filters, minDiscount: d })}
                className="h-4 w-4 accent-[#E8731A]"
              />
              {d}% {t("and above")}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

// Removable chips for every active filter + "Clear all"
export function ActiveFilters({ filters, onChange, onClear }) {
  const { t } = useLanguage();
  const chips = [
    ...(filters.minPrice !== PRICE_MIN || filters.maxPrice !== PRICE_MAX
      ? [[`Rs. ${filters.minPrice} - ${filters.maxPrice}`, () => onChange({ ...filters, minPrice: PRICE_MIN, maxPrice: PRICE_MAX })]]
      : []),
    ...(filters.minDiscount ? [[`${filters.minDiscount}%+ ${t("off")}`, () => onChange({ ...filters, minDiscount: 0 })]] : []),
  ];
  if (!chips.length) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {chips.map(([label, remove]) => (
        <span key={label} className="flex items-center gap-1 rounded-full bg-[#E8731A]/15 py-1 pl-3 pr-1.5 text-xs font-medium text-[#E8731A]">
          {label}
          <button onClick={remove} aria-label={t("Remove {label}", { label })} className="rounded-full p-0.5 hover:bg-[#E8731A]/20">
            <X size={14} />
          </button>
        </span>
      ))}
      <button onClick={onClear} className="text-xs font-medium text-gray-500 underline">
        {t("Clear all")}
      </button>
    </div>
  );
}

// Slide-up drawer that holds the filters on mobile
export function FilterDrawer({ filters, onChange, onClear, onClose, count }) {
  const { t } = useLanguage();
  const ref = useDialog(onClose);
  return (
    <div className="animate-fade-in fixed inset-0 z-[60] flex items-end bg-black/60 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={t("Filters")}
        tabIndex={-1}
        className="animate-slide-up flex max-h-[85vh] w-full flex-col rounded-t-2xl bg-white outline-none"
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
          <h2 className="text-lg font-bold text-maroon">{t("Filters")}</h2>
          <button onClick={onClose} aria-label={t("Close filters")} className="rounded-full p-1 hover:bg-gray-100">
            <X size={22} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4">
          <FilterBar filters={filters} onChange={onChange} />
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-gray-200 p-4">
          <button onClick={onClear} className="rounded-lg border border-gray-300 py-2.5 text-sm font-medium">
            {t("Clear all")}
          </button>
          <button onClick={onClose} className="rounded-lg bg-[#E8731A] py-2.5 text-sm font-semibold text-white">
            {t("Show {count} results", { count })}
          </button>
        </div>
      </div>
    </div>
  );
}
