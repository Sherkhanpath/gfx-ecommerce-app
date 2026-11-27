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
import { getAdminDevice, saveTemplate } from "../services/coverService.js";
import { generatedTemplateFile } from "../data/phoneTemplate.js";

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

// ---------------------------------------------------------------- bulk template tools
// Fingerprint of a template picture (downsized, so the same drawing gives the same text)
function fingerprint(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 24;
        c.height = 48;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, 24, 48);
        const d = ctx.getImageData(0, 0, 24, 48).data;
        let out = "";
        for (let i = 0; i < d.length; i += 4) out += d[i + 3] < 40 ? "0" : d[i] < 90 ? "1" : "2";
        resolve(out);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// 1) find models that share the same template picture, 2) give every model without its own template a generated one.
// Each generated template has its own size, camera, flash and side buttons.
function TemplateTools({ templates, onDone }) {
  const showToast = useToast();
  const [busy, setBusy] = useState("");
  const [dups, setDups] = useState(null); // null = not scanned, else [[modelId, ...], ...]

  const allIds = BRAND_MODELS.flatMap((b) => b.models.map((m) => m.id));
  const missing = allIds.filter((id) => !templates[id]);

  const scan = async () => {
    setBusy("Scanning...");
    const groups = {};
    const ids = Object.keys(templates).filter((id) => templates[id]);
    for (let i = 0; i < ids.length; i += 6) {
      const part = ids.slice(i, i + 6);
      const prints = await Promise.all(part.map((id) => fingerprint(templates[id])));
      part.forEach((id, k) => prints[k] && (groups[prints[k]] ||= []).push(id));
    }
    setDups(Object.values(groups).filter((g) => g.length > 1));
    setBusy("");
  };

  const generate = async (ids) => {
    let done = 0;
    try {
      for (let i = 0; i < ids.length; i += 3) {
        await Promise.all(ids.slice(i, i + 3).map(async (id) => (await saveTemplate(id, await generatedTemplateFile(id)), done++)));
        setBusy(`Saving ${done} / ${ids.length}...`);
      }
      showToast(`Generated ${done} different templates`);
    } catch (ex) {
      if (!ex.handled) showToast(ex.message || "Something went wrong", "error");
    }
    setBusy("");
    setDups(null);
    await onDone();
  };

  const dupIds = (dups || []).flat();
  return (
    <section className="rounded-lg bg-white p-5 shadow-sm">
      <h3 className="font-semibold text-[#4A0E1E]">Template tools</h3>
      <p className="mt-1 text-xs text-gray-500">Every model gets its own template: different size, camera, flash light and volume / power buttons.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <button onClick={scan} disabled={!!busy} className="rounded-md border border-gray-400 px-3 py-1.5 font-medium hover:bg-gray-100 disabled:opacity-50">
          Find models with the same template
        </button>
        {dups && dups.length > 0 && (
          <button
            onClick={() => window.confirm(`Replace the template of ${dupIds.length} models with a different generated one each?`) && generate(dupIds)}
            disabled={!!busy}
            className="rounded-md bg-[#4A0E1E] px-3 py-1.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            Make {dupIds.length} models different
          </button>
        )}
        {missing.length > 0 && (
          <button
            onClick={() => window.confirm(`Generate a template for ${missing.length} models that have none?`) && generate(missing)}
            disabled={!!busy}
            className="rounded-md border border-[#4A0E1E] px-3 py-1.5 font-medium text-[#4A0E1E] hover:bg-[#4A0E1E] hover:text-white disabled:opacity-50"
          >
            Generate for all {missing.length} models without a template
          </button>
        )}
        <button
          onClick={() => window.confirm(`Re-create the templates of all ${allIds.length} models in the new realistic style (glossy case, real camera islands)? Existing templates are replaced.`) && generate(allIds)}
          disabled={!!busy}
          className="rounded-md border border-[#4A0E1E] px-3 py-1.5 font-medium text-[#4A0E1E] hover:bg-[#4A0E1E] hover:text-white disabled:opacity-50"
        >
          Regenerate all {allIds.length} templates (realistic style)
        </button>
        {busy && <span className="text-gray-600">{busy}</span>}
      </div>
      {dups && (
        <div className="mt-3 text-sm">
          {dups.length === 0 ? (
            <p className="text-green-700">No two models share the same template.</p>
          ) : (
            <ul className="space-y-1 text-gray-700">
              {dups.map((g) => (
                <li key={g[0]}><span className="font-semibold">{g.length} models share one template:</span> {g.map(modelLabel).join(", ")}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- the tab
// Covers are added with the Add Product form (model -> template -> design image -> details).
// This tab manages the model templates and the products launched for the selected model.
export default function DeviceCoversTab() {
  const [data, setData] = useState({ templates: {}, counts: {} }); // templates: { modelId: url }, counts: { modelId: n }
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
      <TemplateTools templates={data.templates} onDone={loadDevice} />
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
