import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Search, X } from "lucide-react";
import SmartImage from "./SmartImage.jsx";
import ProductModal from "./ProductModal.jsx";
import { useDevice } from "../context/DeviceContext.jsx";
import { formatPrice, productsForDevice } from "../data/products.js";
import { toCard } from "../data/productCards.js";
import useProducts from "../hooks/useProducts.js";
import { deviceLabel } from "../data/phones.js";
import useDialog from "../hooks/useDialog.js";
import useOpenProduct from "../hooks/useOpenProduct.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { TSHIRT_CATEGORY } from "../data/productCategories.js";

// Every word typed must appear in the title or keywords
export function searchProducts(list, q) {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return list.filter((p) => {
    const text = `${p.title} ${p.keywords.join(" ")}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

// Full-screen search with debounced live results
export default function SearchOverlay({ onClose }) {
  const ref = useDialog(onClose);
  const { device } = useDevice();
  const { products: raw } = useProducts();
  const allProducts = useMemo(() => raw.map(toCard), [raw]);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [allDevices, setAllDevices] = useState(false);
  const [selected, setSelected] = useState(null);
  const openProduct = useOpenProduct(setSelected);
  const { t } = useLanguage();

  // 300ms debounce
  useEffect(() => {
    const timer = setTimeout(() => setQuery(input), 300);
    return () => clearTimeout(timer);
  }, [input]);

  const scope = device && !allDevices ? productsForDevice(device, allProducts) : allProducts;
  const results = searchProducts(scope, query);
  const typing = input.trim() !== query.trim();

  return createPortal(
    <div
      className="animate-fade-in fixed inset-0 z-[60] bg-black/60 sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={t("Search products")}
        tabIndex={-1}
        className="animate-scale-in mx-auto flex h-full w-full max-w-2xl flex-col bg-white outline-none sm:h-auto sm:max-h-[85vh] sm:rounded-2xl sm:shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3">
          <Search size={20} className="text-gray-400" />
          <input
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("Search by title or keyword")}
            aria-label={t("Search")}
            className="flex-1 bg-transparent py-1 text-base outline-none"
          />
          <button onClick={onClose} aria-label={t("Close search")} className="rounded-full p-1 hover:bg-gray-100">
            <X size={22} />
          </button>
        </div>

        {device && (
          <label className="flex items-center gap-2 border-b border-gray-200 px-4 py-2 text-xs text-gray-600">
            <input type="checkbox" checked={allDevices} onChange={(e) => setAllDevices(e.target.checked)} className="accent-[#E8731A]" />
            {t("Search all devices (otherwise only {device} covers)", { device: deviceLabel(device) })}
          </label>
        )}

        <div className="flex-1 overflow-y-auto p-3">
          {!query.trim() && !typing && <p className="py-10 text-center text-sm text-gray-500">{t("Start typing to search covers")}</p>}
          {query.trim() && !typing && results.length === 0 && (
            <p className="py-10 text-center text-sm text-gray-500">{t("No results for “{q}”", { q: query.trim() })}</p>
          )}
          <ul className="space-y-1">
            {!typing &&
              results.slice(0, 30).map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => openProduct(p)}
                    className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-gray-100"
                  >
                    <SmartImage
                      src={p.image}
                      fallbacks={p.fallbacks}
                      alt=""
                      variant={p.category === TSHIRT_CATEGORY ? "product" : p.designs ? "bundle" : "case"}
                      design={p.design}
                      designs={p.designs}
                      hue={p.hue}
                      name={p.printedName}
                      device={p.device}
                      className="h-16 w-14 shrink-0 rounded bg-gray-50"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-medium">{p.title}</span>
                      <span className="text-xs text-gray-500">{formatPrice(p.price)}</span>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </div>
      </div>
      {selected && <ProductModal product={selected} onClose={() => setSelected(null)} />}
    </div>,
    document.body
  );
}
