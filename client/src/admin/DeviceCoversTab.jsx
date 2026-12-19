import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ModelPicker } from "../components/DeviceSelector.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { ErrorState } from "../components/SectionState.jsx";
import { useToast } from "../components/Toast.jsx";
import { BRAND_MODELS, findBrand, findModel, modelLabel } from "../data/devices.js";
import { imageUrl, isHidden } from "../data/productCards.js";
import { cloudinaryUrl } from "../utils/cloudinaryUrl.js";
import { formatPrice } from "../data/products.js";
import useProducts from "../hooks/useProducts.js";
import { deleteProduct, toggleVisibility } from "../services/productService.js";
import { getAdminDevice } from "../services/coverService.js";

// ---------------------------------------------------------------- Section A: device + model picker
function DevicePicker({ brandId, setBrandId, modelId, setModelId, isAvailable }) {
  return (
    <section className="rounded-lg bg-white p-5 shadow-sm">
      <ModelPicker brandId={brandId} modelId={modelId} onBrand={(b) => (setBrandId(b), setModelId(""))} onModel={setModelId} isAvailable={isAvailable} />
    </section>
  );
}

// ---------------------------------------------------------------- Section B: products launched for the model
// Only the products added for the selected model, with Hide / Show and Delete.
function ModelProducts({ modelId }) {
  const showToast = useToast();
  const { products, loading, error, reload } = useProducts({ admin: true });
  const [toDelete, setToDelete] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // A product belongs to the model through its list of models (older products: the single modelId)
  const items = products.filter((p) => p.modelIds?.includes(modelId) || p.modelId === modelId);
  const fail = (ex) => ex.handled || showToast(ex.message || "Something went wrong", "error");

  const toggle = async (p) => {
    setBusyId(p._id);
    try {
      await toggleVisibility(p._id);
      showToast(isHidden(p) ? "Product is now visible" : "Product hidden");
      await reload(true);
    } catch (ex) {
      fail(ex);
    }
    setBusyId(null);
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteProduct(toDelete._id);
      showToast("Product deleted");
      await reload(true);
    } catch (ex) {
      fail(ex);
    }
    setDeleting(false);
    setToDelete(null);
  };

  return (
    <section className="rounded-lg bg-white p-5 shadow-sm">
      <h3 className="font-semibold text-[#4A0E1E]">
        Products for {modelLabel(modelId)}{!loading && !error && <span className="ml-2 text-sm font-medium text-gray-500">({items.length})</span>}
      </h3>
      {error ? (
        <ErrorState onRetry={reload} />
      ) : loading ? (
        <ul className="mt-4 space-y-3" aria-hidden="true">
          {[0, 1, 2].map((i) => <li key={i} className="skeleton h-20 rounded-lg" />)}
        </ul>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-500">No products for this model yet</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((p) => (
            <li key={p._id} className={`flex flex-wrap items-center gap-3 rounded-lg p-2 ring-1 ring-gray-200 ${isHidden(p) ? "opacity-70" : ""}`}>
              <img src={cloudinaryUrl(imageUrl(p), 400)} alt={p.name} width={48} height={80} loading="lazy" decoding="async" className="h-20 w-12 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-semibold">
                  {p.name}
                  {isHidden(p) && <span className="ml-2 rounded bg-gray-200 px-1.5 py-0.5 text-xs font-medium text-gray-600">Hidden</span>}
                </p>
                <p className="mt-1">
                  <span className="font-bold">{formatPrice(p.newRate)}</span>{" "}
                  <span className="text-gray-400 line-through">{formatPrice(p.oldRate)}</span>{" "}
                  <span className="font-semibold text-green-700">{p.discount}% OFF</span>
                </p>
              </div>
              <button
                onClick={() => toggle(p)}
                disabled={busyId === p._id}
                className="rounded-md border border-gray-400 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                {isHidden(p) ? "Show" : "Hide"}
              </button>
              <button onClick={() => setToDelete(p)} className="rounded-md border border-red-600 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-600 hover:text-white">
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      {toDelete && (
        <ConfirmDialog
          message="Are you sure you want to delete this product?"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => !deleting && setToDelete(null)}
        />
      )}
    </section>
  );
}

export default function DeviceCoversTab() {
  const [data, setData] = useState({ counts: {} });
  const [failed, setFailed] = useState(false);
  const [brandId, setBrandId] = useState("");
  const [modelId, setModelId] = useState("");
  const picked = useRef(false); // the first model with products is pre-selected only once

  const loadDevice = useCallback(async () => {
    setFailed(false);
    try {
      setData(await getAdminDevice());
    } catch (ex) {
      if (!ex.handled) setFailed(true);
    }
  }, []);
  useEffect(() => {
    loadDevice();
  }, [loadDevice]);

  // Device and model start filled in: the first model that already has products
  useEffect(() => {
    if (picked.current || !Object.keys(data.counts).length) return;
    const first = BRAND_MODELS.flatMap((b) => b.models.map((m) => ({ b, m }))).find(({ m }) => data.counts[m.id] > 0);
    picked.current = true;
    if (first) (setBrandId(first.b.id), setModelId(first.m.id));
  }, [data]);

  // Same as the user panel: only devices / models that have products are listed (hidden ones count, so they can be shown again)
  const isAvailable = useMemo(
    () => (Object.keys(data.counts).length ? (id) => (data.counts[id] || 0) > 0 : undefined),
    [data.counts]
  );

  if (failed) return <ErrorState onRetry={loadDevice} />;

  return (
    <div className="space-y-6">
      <DevicePicker
        isAvailable={isAvailable}
        brandId={brandId}
        setBrandId={(b) => ((picked.current = true), setBrandId(b))}
        modelId={modelId}
        setModelId={(m) => ((picked.current = true), setModelId(m))}
      />
      {findModel(brandId, modelId) && (
        <>
          <h2 className="text-lg font-bold text-[#4A0E1E]">{findBrand(brandId)?.name} {findModel(brandId, modelId).name}</h2>
          <ModelProducts modelId={modelId} />
        </>
      )}
    </div>
  );
}
