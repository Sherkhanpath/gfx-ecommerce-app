import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import DeviceSelector from "../components/DeviceSelector.jsx";
import { generatedTemplate } from "../data/phoneTemplate.js";
import { CoverPhoto, useOutlineMask } from "../components/CoverArt.jsx";
import WishlistButton from "../components/WishlistButton.jsx";
import useRequireLogin from "../hooks/useRequireLogin.js";
import { useProductPopup } from "../context/ProductPopupContext.jsx";
import { ErrorState } from "../components/SectionState.jsx";
import { findBrand, findModel, loadSelectedDevice, modelLabel, saveSelectedDevice } from "../data/devices.js";
import { calcDiscount, toCard } from "../data/productCards.js";
import { formatPrice } from "../data/products.js";
import { getModelCovers } from "../services/coverService.js";
import useDeviceModels from "../hooks/useDeviceModels.js";
import { useLanguage } from "../context/LanguageContext.jsx";

const FIRST = 10; // shown first, "View all" loads up to 20
const MAX = 20;
const grid = "grid grid-cols-2 gap-4 lg:grid-cols-4";

function SkeletonGrid() {
  return (
    <div className={grid} aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="skeleton aspect-[3/5] rounded-xl" />
      ))}
    </div>
  );
}

// View-only cover: artwork under the template, then name and prices (not clickable)
function Cover({ cover, template, mask }) {
  const { t } = useLanguage();
  const discount = cover.discount ?? calcDiscount(cover.oldRate, cover.newRate);
  return (
    <div className="select-none overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-100">
      <div className="relative">
        {discount ? (
          <span className="absolute right-2 top-2 z-20 rounded bg-badge px-2 py-1 text-xs font-bold text-white">{discount}% {t("OFF")}</span>
        ) : null}
        <CoverPhoto image={cover.image?.url} template={template} mask={mask} frame={3 / 4} width={400} />
      </div>
      <div className="p-3">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-5">{cover.name}</h3>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-bold">{formatPrice(cover.newRate)}</span>
          <span className="text-sm text-gray-400 line-through">{formatPrice(cover.oldRate)}</span>
        </div>
      </div>
    </div>
  );
}

// A product added for this model: its artwork sits inside the model's template, with name, model and prices.
// Click (or Enter) opens the product popup after the login gate, like every product card.
function ProductCover({ product, template, mask, modelName }) {
  const { t } = useLanguage();
  const openProduct = useProductPopup();
  const requireLogin = useRequireLogin();
  const open = () => requireLogin({ type: "open-product", productId: product.id }) && openProduct({ ...product, template: template || null });
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open())}
      className="cursor-pointer select-none overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-100 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
    >
      <div className="relative">
        {product.discount ? (
          <span className="absolute right-2 top-2 z-20 rounded bg-badge px-2 py-1 text-xs font-bold text-white">{product.discount}% {t("OFF")}</span>
        ) : null}
        <WishlistButton productId={product.id} className="absolute bottom-2 right-2 z-20" />
        <CoverPhoto image={product.image} template={template} mask={mask} frame={3 / 4} width={400} />
      </div>
      <div className="p-3">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-5">{product.title}</h3>
        <p className="mt-0.5 truncate text-xs text-gray-500">{modelName || product.deviceLabel}</p>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-bold">{formatPrice(product.price)}</span>
          <span className="text-sm text-gray-400 line-through">{formatPrice(product.oldPrice)}</span>
        </div>
      </div>
    </div>
  );
}

// /device-cover: pick a device + model, Search shows only that exact model's covers.
// The URL (?brand=apple&model=apple-iphone-11) is the source of truth for the selection.
export default function DeviceCover() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  // Only devices / models that have covers are offered. If the stats could not be loaded, everything is listed.
  const { stats, loaded } = useDeviceModels();
  const isAvailable = useMemo(
    () => (loaded && Object.keys(stats).length ? (id) => (stats[id]?.coverCount || 0) > 0 : undefined),
    [loaded, stats]
  );
  // Invalid or unavailable brand / model values behave like "nothing selected"
  const rawBrand = findBrand(params.get("brand"));
  const rawModel = rawBrand ? findModel(rawBrand.id, params.get("model")) : null;
  const brand = rawBrand && (!isAvailable || rawBrand.models.some((m) => isAvailable(m.id))) ? rawBrand : null;
  const model = brand && rawModel && (!isAvailable || isAvailable(rawModel.id)) ? rawModel : null;
  const brandId = brand?.id || "";
  const modelId = model?.id || "";

  const [searched, setSearched] = useState(modelId); // model id whose covers are shown ("" = none)
  const [data, setData] = useState(null); // { total, template, covers }
  const [loading, setLoading] = useState(false);
  const [more, setMore] = useState(false); // "View all" loading
  const [error, setError] = useState(false);
  const req = useRef(0); // ignores answers that arrive after the selection changed
  const tpl = data ? data.template || generatedTemplate(searched) : null; // own generated template when none is uploaded
  const mask = useOutlineMask(tpl);
  // First visit without params: restore the saved device into the URL
  useEffect(() => {
    if ([...params.keys()].length) return;
    const saved = loadSelectedDevice();
    if (saved) setParams({ brand: saved.brand.id, model: saved.model.id }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep storage and the navbar chip in line with the URL
  useEffect(() => {
    if (modelId) saveSelectedDevice(brandId, modelId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandId, modelId]);

  const load = useCallback(async (id, limit = FIRST) => {
    const mine = ++req.current;
    limit === FIRST ? setLoading(true) : setMore(true);
    setError(false);
    try {
      const res = await getModelCovers(id, limit);
      if (mine === req.current) setData(res);
    } catch {
      if (mine === req.current) setError(true);
    } finally {
      if (mine === req.current) (setLoading(false), setMore(false));
    }
  }, []);

  // Fetch for the searched model; hide everything when it is cleared or the selection moves on
  useEffect(() => {
    req.current++;
    setData(null);
    setError(false);
    if (searched && searched === modelId) load(searched);
    else setLoading(false);
  }, [searched, load]); // eslint-disable-line react-hooks/exhaustive-deps

  // A different device / model hides the old covers until Search is pressed again
  useEffect(() => {
    if (searched && searched !== modelId) setSearched("");
  }, [modelId]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickBrand = (id) => {
    saveSelectedDevice();
    setParams(id ? { brand: id } : {});
  };
  const pickModel = (id) => setParams(id ? { brand: brandId, model: id } : { brand: brandId });
  // Same as the navbar chip "x": instant reset
  const clear = () => {
    saveSelectedDevice();
    setSearched("");
    setParams({});
  };

  const showing = searched && searched === modelId;
  const covers = data?.covers || [];
  const products = (data?.products || []).map(toCard); // products added for this model: clickable, open the popup

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="text-2xl font-bold text-maroon md:text-3xl">{t("Device Cover")}</h1>
        <div className="mt-5 max-w-3xl">
          <DeviceSelector
            brandId={brandId}
            modelId={modelId}
            loading={loading}
            isAvailable={isAvailable}
            onBrand={pickBrand}
            onModel={pickModel}
            onSearch={() => (searched === modelId ? load(modelId) : setSearched(modelId))}
            onClear={clear}
          />
        </div>

        <section className="mt-8">
          {!showing && <p className="py-12 text-center text-sm text-gray-500">{t("Select a device and model to see covers")}</p>}
          {showing && loading && <SkeletonGrid />}
          {showing && !loading && error && <ErrorState onRetry={() => load(modelId)} />}
          {showing && !loading && !error && data && data.total === 0 && (
            <p className="py-12 text-center text-sm text-gray-500">{t("Not available")}</p>
          )}
          {showing && !loading && !error && data && data.total > 0 && (
            <>
              <h2 className="mb-4 text-lg font-bold">{t("Covers for {device}", { device: modelLabel(model.id) })}</h2>
              
              <div className={grid}>
                {products.map((p) => (
                  <ProductCover key={p.id} product={p} template={tpl} mask={mask} modelName={modelLabel(model.id)} />
                ))}
                {covers.map((c) => (
                  <Cover key={c._id} cover={c} template={tpl} mask={mask} />
                ))}
              </div>
              {data.total > FIRST && covers.length + products.length <= FIRST && (
                <div className="mt-6 text-center">
                  <button
                    disabled={more}
                    onClick={() => load(modelId, MAX)}
                    className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold hover:bg-gray-100 disabled:opacity-50"
                  >
                    {more ? t("Loading...") : t("View all")}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
