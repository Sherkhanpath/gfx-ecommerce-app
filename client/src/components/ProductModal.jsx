import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Star, X } from "lucide-react";
import CoverLayers from "./CoverLayers.jsx";
import SmartImage from "./SmartImage.jsx";
import { CoverPhoto, useOutlineMask } from "./CoverArt.jsx";
import useModelTemplate from "../hooks/useModelTemplate.js";
import { useToast } from "./Toast.jsx";
import WishlistButton from "./WishlistButton.jsx";
import { useCart } from "../context/CartContext.jsx";
import { formatPrice } from "../data/products.js";
import useDialog from "../hooks/useDialog.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { TSHIRT_CATEGORY } from "../data/productCategories.js";
import ProductSizeStock from "./ProductSizeStock.jsx";

function Stars({ rating }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={16} className={n <= Math.round(rating) ? "fill-[#E8731A] text-[#E8731A]" : "text-gray-300"} />
      ))}
    </span>
  );
}

// Product popup. Pure state: it never touches the URL or opens a page.
export default function ProductModal({ product, onClose }) {
  const ref = useDialog(onClose);
  const showToast = useToast();
  const { t } = useLanguage();
  const { add } = useCart();
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState(0); // gallery slide: 0 = Back, then Side
  const touchX = useRef(null);
  const outOfStock = product.stock === 0;
  const isTShirt = product.category === TSHIRT_CATEGORY;
  const isBundle = !!product.designs;
  // Bundles list each case on its own; any other product shows only its own picture
  const slides = [{ key: "back", label: "Back view" }, ...(product.views || []).map((v) => ({ ...v, label: "Side" }))];
  const hasViews = !isBundle && slides.length > 1;
  const swipe = (e) => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 40) setView((i) => Math.min(slides.length - 1, Math.max(0, i + (dx < 0 ? 1 : -1))));
  };
  const gallery = isBundle ? product.designs.map((d) => ({ design: d.design, hue: d.hue })) : [];

  // The phone template (camera cutout) of the product's model: given by the page, or fetched for the first model
  const template = useModelTemplate(product, isBundle || isTShirt);
  const mask = useOutlineMask(template);

  const soon = () => showToast(t("Coming soon"));
  const addToCart = async () => {
    setAdding(true);
    await add(product.id);
    setAdding(false);
  };

  return createPortal(
    <div
      className="animate-fade-in fixed inset-0 z-[60] flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={product.title}
        tabIndex={-1}
        className={`animate-scale-in relative h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-2xl bg-white p-4 shadow-2xl outline-none sm:rounded-2xl sm:p-6 md:h-[min(92vh,640px)] ${isTShirt ? "md:overflow-hidden" : ""}`}
      >
        <WishlistButton productId={product.id} className="absolute right-12 top-3 z-10" />
        <button onClick={onClose} aria-label={t("Close")} className="absolute right-3 top-3 z-10 rounded-full bg-gray-100 p-1.5 hover:bg-gray-200">
          <X size={20} />
        </button>

        <div className={`grid gap-6 md:grid-cols-2 ${isTShirt ? "md:h-full" : ""}`}>
          {/* Gallery: same picture box (3:4) for every product, the phone is centred inside it */}
          <div className={isTShirt ? "md:h-full md:overflow-y-auto" : undefined}>
            <div
              className={`mx-auto ${isBundle ? "" : "max-w-xs"} overflow-hidden rounded-xl bg-gray-50`}
              onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
              onTouchEnd={swipe}
            >
              {hasViews && view > 0 ? (
                <div className="flex aspect-[3/4] items-center justify-center p-4">
                  <img src={slides[view].url} alt={t(slides[view].label)} className="max-h-full max-w-full object-contain" />
                </div>
              ) : isBundle ? (
                <SmartImage src={product.image} alt={product.title} variant="bundle" designs={product.designs} width={800} className="aspect-[4/3]" />
              ) : template ? (
                <CoverPhoto image={product.image} template={template} mask={mask} frame={3 / 4} width={800} />
              ) : (
                <SmartImage src={product.image} fallbacks={product.fallbacks} alt={product.title} variant={isTShirt ? "product" : "case"} width={800} className="aspect-[3/4]" />
              )}
            </div>
            {hasViews && (
              <>
                <div className="mt-3 flex justify-center gap-2">
                  {slides.map((sl, i) => (
                    <button
                      key={sl.key}
                      type="button"
                      onClick={() => setView(i)}
                      aria-label={t(sl.label)}
                      aria-pressed={view === i}
                      className={`h-16 w-14 overflow-hidden rounded-lg border-2 bg-gray-50 ${view === i ? "border-[#E8731A]" : "border-gray-200"}`}
                    >
                      {sl.key === "back" ? (
                        template ? <CoverPhoto image={product.image} template={template} mask={mask} frame={14 / 16} width={200} /> : <SmartImage src={product.image} alt="" width={200} className="h-full w-full" />
                      ) : (
                        <img src={sl.url} alt="" className="h-full w-full object-contain p-1" />
                      )}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex justify-center gap-1.5 md:hidden" aria-hidden="true">
                  {slides.map((sl, i) => (
                    <span key={sl.key} className={`h-1.5 w-1.5 rounded-full ${view === i ? "bg-[#E8731A]" : "bg-gray-300"}`} />
                  ))}
                </div>
              </>
            )}
            {isBundle && (
              <div className="mt-3 grid grid-cols-3 gap-3">
                {gallery.map((g, i) => (
                  <div key={i} className="overflow-hidden rounded-lg">
                    <SmartImage alt="" {...g} className="aspect-square bg-gray-50" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className={`md:pr-1 ${isTShirt ? "md:h-full md:overflow-y-auto" : ""}`}>
            <h2 className="pr-8 text-lg font-bold leading-snug text-maroon sm:text-xl">{product.title}</h2>
            <div className="mt-2 flex items-center gap-2 text-sm text-gray-600">
              <Stars rating={product.rating} />
              <span>{product.rating} ({product.reviews} {t("reviews")})</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="text-2xl font-bold">{formatPrice(product.price)}</span>
              <span className="text-gray-400 line-through">{formatPrice(product.oldPrice)}</span>
              <span className="rounded bg-badge px-2 py-1 text-xs font-bold text-white">{product.discount}% {t("OFF")}</span>
            </div>
            {isTShirt ? (
              <ProductSizeStock variants={product.variants} className="mt-3 text-sm" />
            ) : outOfStock ? (
              <p className="mt-2 text-sm font-semibold text-red-600">{t("Out of stock")}</p>
            ) : (
              product.stock > 0 && <p className="mt-2 text-sm font-semibold text-green-700">{t("Stock")}: {product.stock}</p>
            )}
            <p className="mt-3 text-sm text-gray-600">{(product.description || "").replace(/^Made for (.*)\.$/, (_, d) => t("Made for {device}.", { device: d }))}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-gray-600">
              {product.features.map((f) => (
                <li key={f}>{t(f)}</li>
              ))}
            </ul>

            {!isTShirt && <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                onClick={addToCart}
                disabled={outOfStock || adding}
                className="rounded-lg border-2 border-[#4A0E1E] py-2.5 text-sm font-semibold text-[#4A0E1E] transition hover:bg-[#4A0E1E] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#e8c45a] dark:text-[#e8c45a]"
              >
                {outOfStock ? t("Out of stock") : adding ? t("Adding...") : t("Add to Cart")}
              </button>
              <button onClick={soon} disabled={outOfStock} className="rounded-lg bg-[#E8731A] py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
                {t("Buy Now")}
              </button>
            </div>}
          </div>
        </div>
        {!isTShirt && <CoverLayers />}
      </div>
    </div>,
    document.body
  );
}
