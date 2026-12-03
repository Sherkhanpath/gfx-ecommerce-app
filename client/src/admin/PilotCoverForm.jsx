import { useEffect, useRef, useState } from "react";
import SearchSelect from "../components/SearchSelect.jsx";
import { useToast } from "../components/Toast.jsx";
import { BRAND_MODELS, brandOfModel, findBrand, modelLabel } from "../data/devices.js";
import { checkImage, templateShapeError } from "../data/imageCheck.js";
import cleanTemplate from "../data/cleanTemplate.js";
import { generatedTemplateFile } from "../data/phoneTemplate.js";
import { imageUrl } from "../data/productCards.js";
import { approveCoverTemplate, getAdminDevice, saveTemplate } from "../services/coverService.js";
import { previewCoverVariants, publishCoverVariants } from "../services/productService.js";
import ImageZoom from "./ImageZoom.jsx";
import { CoverProductFields, Field, useProductModule } from "./ProductFormFields.jsx";

const primaryDefault = "samsung-galaxy-s25-ultra";
const templateReady = (settings, id) => Boolean(settings?.approvedTemplates?.[id]);
const button = "rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium hover:bg-gray-100 disabled:opacity-50";
const action = "rounded-lg bg-[#4A0E1E] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";

function PreviewImages({ preview, model }) {
  const [zoom, setZoom] = useState(null);
  const views = [["Main View", preview?.mainUrl], ["Side View", preview?.sideUrl]].filter(([, url]) => url);
  return views.length > 0 && (
    <div className="mt-3 flex gap-4 text-xs text-gray-700">
      {zoom && <ImageZoom label={`${model} · ${zoom.label}`} src={zoom.url} onClose={() => setZoom(null)} />}
      {views.map(([label, url]) => (
        <figure key={label}>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={`Open ${model} ${label} preview`}
            title="Click to view larger"
            onClick={() => setZoom({ label, url })}
            className="block cursor-zoom-in"
          >
            <img src={url} alt={label} className="h-36 w-24 bg-gray-50 object-contain" />
          </button>
          <figcaption className="mt-1 text-center">{label}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export default function PilotCoverForm({ product, modules, onClose, onDone }) {
  const showToast = useToast();
  const module = useProductModule(product.section, modules);
  const stored = product.coverVariantSet;
  const [primary, setPrimary] = useState(stored?.primaryModelId || product.modelId || primaryDefault);
  const [models, setModels] = useState(product.modelIds?.length ? product.modelIds : [primary]);
  const [brandId, setBrandId] = useState(brandOfModel(primary)?.id || "");
  const [values, setValues] = useState({
    description: product.description || product.name || "",
    oldRate: String(product.oldRate), newRate: String(product.newRate),
    stock: String(product.countInStock ?? 0), status: product.status === "inactive" ? "inactive" : "active",
  });
  const [settings, setSettings] = useState(null);
  const [image, setImage] = useState(null);
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState("");
  const [failure, setFailure] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const input = useRef(null);
  const source = stored?.sourceArtwork?.url || imageUrl(product);
  const brand = findBrand(brandId);

  useEffect(() => {
    let current = true;
    getAdminDevice().then(
      (next) => { if (current) setSettings(next); },
      (error) => { if (current) setFailure(error.message); },
    );
    return () => { current = false; };
  }, []);

  const clearReview = () => {
    setReview(null);
    setFailure("");
  };
  const add = (id) => {
    clearReview();
    setModels((list) => list.includes(id) ? list : [...list, id]);
  };
  const remove = (id) => {
    const next = models.filter((model) => model !== id);
    if (!next.length) return;
    clearReview();
    setModels(next);
    if (primary === id) setPrimary(next[0]);
  };
  const set = (key) => (e) => {
    setFieldErrors((previous) => ({ ...previous, [key]: undefined }));
    setValues((previous) => ({ ...previous, [key]: e.target.value }));
  };
  const pickArtwork = async (e) => {
    const file = e.target.files[0];
    clearReview();
    setImage(null);
    if (!file) return;
    setBusy("artwork");
    try {
      const error = await checkImage(file, { maxBytes: 10 * 1024 * 1024 });
      if (error) {
        input.current.value = "";
        setFailure(error);
      } else setImage(file);
    } finally {
      setBusy("");
    }
  };
  const prepareTemplate = async (id, mode, file) => {
    clearReview();
    setBusy(id);
    try {
      if (mode === "upload") {
        const error = await checkImage(file, { pngOnly: true, maxBytes: 3 * 1024 * 1024 }) || await templateShapeError(file);
        if (error) throw new Error(error);
        await saveTemplate(id, await cleanTemplate(file));
      } else if (mode === "generate") {
        await saveTemplate(id, await generatedTemplateFile(id));
      }
      await approveCoverTemplate(id);
      setSettings(await getAdminDevice());
    } catch (error) {
      setSettings(await getAdminDevice().catch(() => settings));
      setFailure(`${modelLabel(id)}: ${error.message}`);
    } finally {
      setBusy("");
    }
  };
  const formData = () => {
    const form = new FormData();
    form.append("primaryModelId", primary);
    form.append("modelIds", JSON.stringify(models));
    if (image) form.append("image", image);
    return form;
  };
  const generate = async () => {
    clearReview();
    setBusy("review");
    try {
      setReview(await previewCoverVariants(product._id, formData()));
    } catch (error) {
      setFailure(error.message);
    } finally {
      setBusy("");
    }
  };
  const save = async (e) => {
    e.preventDefault();
    if (busy || !review?.previewToken) return;
    const errors = {};
    if (!values.description.trim()) errors.description = "Description is required";
    if (!/^\d+$/.test(values.stock)) errors.stock = "Stock must be a whole number, 0 or more";
    if (!(Number(values.oldRate) > 0)) errors.oldRate = "Old rate must be more than 0";
    if (!(Number(values.newRate) > 0 && Number(values.newRate) < Number(values.oldRate))) errors.newRate = "New rate must be positive and lower than Old rate";
    const validModule = module.validate();
    setFieldErrors(errors);
    if (!validModule || Object.keys(errors).length) return;

    const form = formData();
    Object.entries(values).forEach(([key, value]) => form.append(key, value));
    module.append(form);
    form.append("coverPreviewToken", review.previewToken);
    setBusy("saving");
    setFailure("");
    try {
      await publishCoverVariants(product._id, form);
      showToast("Product updated");
      onDone(module.createsModule);
    } catch (error) {
      setFailure(error.message);
      if (error.status === 409 || error.status === 422) {
        setReview(null);
        setSettings(await getAdminDevice().catch(() => settings));
      }
    } finally {
      setBusy("");
    }
  };

  return (
    <form onSubmit={save} noValidate className="space-y-4 rounded-lg bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-[#4A0E1E]">Edit Product</h2>
        <button type="button" disabled={Boolean(busy)} onClick={onClose} className="text-sm text-gray-500 hover:underline">Cancel edit</button>
      </div>
      <fieldset disabled={Boolean(busy)} className="space-y-4">
        <CoverProductFields product={product} values={values} errors={fieldErrors} onChange={set} module={module} />
        <section className="space-y-4 rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-900">Supported Devices &amp; Models</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Device">
              <SearchSelect ariaLabel="Device" value={brandId} onChange={setBrandId}
                options={BRAND_MODELS.map(({ id, name }) => ({ value: id, label: name }))} placeholder="Select a device" />
            </Field>
            {brand && <Field label="Model">
              <SearchSelect ariaLabel="Model" value="" onChange={add} placeholder="Search and add a model"
                options={brand.models.filter((m) => !models.includes(m.id)).map((m) => ({
                  value: m.id, label: m.name, note: templateReady(settings, m.id) ? "Approved" : "Template missing",
                }))} />
            </Field>}
          </div>
          <Field label="Primary model">
            <SearchSelect ariaLabel="Primary model" value={primary}
              onChange={(id) => { if (id) { clearReview(); setPrimary(id); } }}
              options={models.map((id) => ({ value: id, label: modelLabel(id) }))} />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            {models.map((id) => {
              const result = review?.previews.find((p) => p.modelId === id);
              const previous = stored?.variants.find((p) => p.modelId === id);
              const preview = result || (!image && previous ? { mainUrl: previous.main?.url, sideUrl: previous.side?.url } : null);
              const ready = result?.mainUrl || (result?.error !== "Template missing" && templateReady(settings, id));
              const status = !settings ? "Checking template…" : ready ? "Template approved" : "Template missing";
              return (
                <div key={id} className="rounded-lg border border-gray-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold">{modelLabel(id)}</h4>
                    <button type="button" disabled={models.length === 1} onClick={() => remove(id)} className="text-xs text-red-700 disabled:opacity-40">Remove</button>
                  </div>
                  <p className="mt-1 text-xs text-gray-600">{status}</p>
                  {settings && !ready && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {settings.templates?.[id]
                        ? <button type="button" className={button} onClick={() => prepareTemplate(id, "approve")}>Approve saved template</button>
                        : <button type="button" className={button} onClick={() => prepareTemplate(id, "generate")}>Generate template</button>}
                      <label className={`${button} cursor-pointer`}>
                        Upload template
                        <input aria-label={`Upload template for ${modelLabel(id)}`} type="file" accept="image/png" className="sr-only"
                          onChange={(e) => { const file = e.target.files[0]; e.target.value = ""; if (file) prepareTemplate(id, "upload", file); }} />
                      </label>
                    </div>
                  )}
                  {result?.error && result.error !== "Template missing" && <p role="alert" className="mt-2 text-sm text-red-700">{result.error}</p>}
                  <PreviewImages preview={preview} model={modelLabel(id)} />
                </div>
              );
            })}
          </div>
          <Field label="Cover design image">
            <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={pickArtwork} className="block w-full text-sm" />
            {source && (
              image ? <button type="button" onClick={() => { input.current.value = ""; setImage(null); clearReview(); }} className="mt-2 text-sm underline">Use saved artwork</button>
                : <p className="mt-1 text-xs text-gray-600">Using the saved original artwork.</p>
            )}
          </Field>
          <button type="button" disabled={!settings || (!source && !image)} onClick={generate} className={button}>Generate previews</button>
          {busy === "review" && <p role="status" className="text-sm text-gray-600">Generating previews…</p>}
          {review?.previewToken && <p role="status" className="text-sm text-green-700">All selected previews are ready to save.</p>}
        </section>
        {failure && <p role="alert" className="text-sm text-red-700">{failure}</p>}
        <button type="submit" disabled={Boolean(busy) || !review?.previewToken} className={action}>
          {busy === "saving" ? "Saving…" : "Save product and previews"}
        </button>
      </fieldset>
    </form>
  );
}
