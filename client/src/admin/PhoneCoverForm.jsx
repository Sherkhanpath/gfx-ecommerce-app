import { useCallback, useEffect, useId, useRef, useState } from "react";
import SearchSelect from "../components/SearchSelect.jsx";
import { useToast } from "../components/Toast.jsx";
import { BRAND_MODELS, brandOfModel, findBrand, modelLabel } from "../data/devices.js";
import { checkImage } from "../data/imageCheck.js";
import { getCoverTemplates } from "../services/coverService.js";
import { previewCoverVariants, publishCoverVariants } from "../services/productService.js";
import ChangeCoverTemplate from "./ChangeCoverTemplate.jsx";
import ImageZoom from "./ImageZoom.jsx";
import { Field, inputCls, ModuleFields, PricingFields, useProductModule } from "./ProductFormFields.jsx";

const button = "rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 enabled:hover:bg-gray-50 disabled:opacity-50";
const panel = "space-y-2 rounded-lg border border-gray-200 p-3";
const empty = "rounded-lg border border-dashed border-gray-300 bg-gray-50 px-3 py-5 text-center text-sm text-gray-600";
const brandOptions = BRAND_MODELS.map(({ id, name }) => ({ value: id, label: name }));
const fileTypes = "image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp";

function Section({ title, children }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-lg border border-gray-200 bg-white">
      <h3 id={id} className="border-b border-gray-200 px-4 py-3 text-base font-semibold text-[#4A0E1E] sm:px-5">{title}</h3>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

function CoverImage({ label, src, compact = false }) {
  const [zoom, setZoom] = useState(false);
  return (
    <>
      <button type="button" aria-label={`Open ${label}`} aria-haspopup="dialog" onClick={() => setZoom(true)}
        className={`block w-full cursor-zoom-in rounded-lg border border-gray-200 bg-gray-50 p-1 ${compact ? "h-32" : "h-52"}`}>
        <img src={src} alt={label} loading="lazy" className="h-full w-full object-contain" />
      </button>
      {zoom && <ImageZoom label={label} src={src} onClose={() => setZoom(false)} />}
    </>
  );
}

function modelOptions(brandId, settings) {
  return findBrand(brandId)?.models.map(({ id, name }) => ({
    value: id, label: name,
    note: settings ? (settings.approvedTemplates[id] ? "Approved template" : "Template missing") : "",
  })) ?? [];
}

function sideTemplateUrl(settings, modelId) {
  if (!modelId) return "";
  const brand = brandOfModel(modelId)?.id;
  const kind = brand === "apple" || brand === "samsung" ? brand : "generic";
  return settings?.sideTemplates?.[kind] || settings?.sideTemplates?.generic || "";
}

export default function PhoneCoverForm({ onClose, onDone, product, modules }) {
  const id = useId();
  const showToast = useToast();
  const module = useProductModule(product?.section, modules, Boolean(product && product.showInModule !== false));
  const published = product?.coverVariantSet;
  const [draftId] = useState(() => product ? "" : crypto.randomUUID());
  const [primaryId, setPrimaryId] = useState(published?.primaryModelId || "");
  const [primaryBrand, setPrimaryBrand] = useState(brandOfModel(published?.primaryModelId)?.id || "");
  const [extraBrand, setExtraBrand] = useState("");
  const [extraIds, setExtraIds] = useState(published?.previewModelIds ?? []);
  const [values, setValues] = useState(() => ({
    description: product?.description || product?.name || "",
    oldRate: String(product?.oldRate ?? ""), newRate: String(product?.newRate ?? ""),
    stock: String(product?.countInStock ?? 0), status: product?.status === "inactive" ? "inactive" : "active",
  }));
  const [settings, setSettings] = useState(null);
  const [settingsError, setSettingsError] = useState("");
  const [file, setFile] = useState(null);
  const [artworkUrl, setArtworkUrl] = useState("");
  const [artworkError, setArtworkError] = useState("");
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState("");
  const saving = busy === "saving";
  const [failure, setFailure] = useState("");
  const [errors, setErrors] = useState({});
  const [changing, setChanging] = useState(null);
  const artworkInput = useRef(null);
  const request = useRef(0);
  const artwork = file ? artworkUrl : published?.sourceArtwork?.url;
  const currentSide = sideTemplateUrl(settings, primaryId);
  const primaryLabel = primaryId ? modelLabel(primaryId) : "";
  const selectedIds = primaryId ? [primaryId, ...extraIds] : extraIds;
  const extraOptions = modelOptions(extraBrand, settings).filter(({ value }) => value !== primaryId && !extraIds.includes(value));
  const rows = new Map(review?.previews
    .filter((row) => row.templateVersion === (settings?.approvedTemplates[row.modelId] || "")
      && row.sideTemplateUrl === sideTemplateUrl(settings, row.modelId))
    .map((row) => [row.modelId, row]));
  const primaryPreview = rows.get(primaryId);
  const canGenerate = Boolean(primaryId && artwork && !artworkError && settings);
  const canPublish = Boolean(canGenerate && review?.previewToken && selectedIds.every((modelId) => rows.get(modelId)?.mainUrl));
  const publishedPrimary = published?.variants.find((variant) => variant.modelId === primaryId && variant.main?.url);
  const keepPublished = Boolean(!canPublish && !file && !artworkError && publishedPrimary
    && primaryId === published.primaryModelId && extraIds.length === published.previewModelIds?.length
    && extraIds.every((modelId, i) => modelId === published.previewModelIds[i]));
  const canSave = canPublish || keepPublished;
  const rateError = values.oldRate !== "" && values.newRate !== "" && !(Number(values.newRate) < Number(values.oldRate))
    ? "Selling Price must be lower than Old Rate" : "";
  const moduleTitle = module.showNew ? module.newTitle : module.options.find((option) => option.key === module.value)?.title;

  const refreshTemplates = useCallback(async () => {
    const active = ++request.current;
    try {
      const next = await getCoverTemplates();
      if (active === request.current) {
        setSettings(next);
        setSettingsError("");
      }
      return next;
    } catch (error) {
      if (active === request.current) setSettingsError(error.message);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshTemplates();
    window.addEventListener("focus", refreshTemplates);
    return () => { request.current++; window.removeEventListener("focus", refreshTemplates); };
  }, [primaryId, extraIds, refreshTemplates]);

  useEffect(() => {
    if (!review?.previewToken) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshTemplates();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [review?.previewToken, refreshTemplates]);

  useEffect(() => {
    if (!file) {
      setArtworkUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setArtworkUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const editValue = (key) => (e) => {
    setValues((previous) => ({ ...previous, [key]: e.target.value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  };

  const invalidateModels = (ids) => {
    setFailure("");
    setReview((previous) => previous && { previewToken: null, previews: previous.previews.filter((row) => ids.includes(row.modelId)) });
  };
  const selectPrimary = (modelId) => {
    if (modelId === primaryId) return;
    const extras = extraIds.filter((id) => id !== modelId);
    setPrimaryId(modelId);
    setExtraIds(extras);
    invalidateModels([modelId, ...extras]);
  };
  const selectExtras = (ids) => {
    setExtraIds(ids);
    invalidateModels([primaryId, ...ids]);
  };

  const pickArtwork = async (e) => {
    const input = e.target;
    const picked = input.files[0];
    if (!picked) return;
    setFile(null);
    setReview(null);
    setArtworkError("");
    setFailure("");
    setBusy("artwork");
    try {
      const problem = await checkImage(picked, { maxBytes: 10 * 1024 * 1024 });
      if (problem) throw new Error(problem);
      const bitmap = await createImageBitmap(picked).catch(() => { throw new Error("Choose a valid JPG, PNG or WEBP image."); });
      const { width, height } = bitmap;
      bitmap.close();
      if (width < 800 || height < 1600) throw new Error("Cover design must be at least 800 × 1600 px.");
      setFile(picked);
    } catch (error) {
      input.value = "";
      setArtworkError(error.message);
    } finally {
      setBusy("");
    }
  };

  const formData = () => {
    const data = new FormData();
    data.append("primaryDeviceId", primaryBrand);
    data.append("primaryModelId", primaryId);
    data.append("previewModelIds", JSON.stringify(extraIds));
    if (draftId) data.append("coverDraftId", draftId);
    if (file) data.append("image", file);
    return data;
  };

  const generate = async () => {
    if (!canGenerate || busy) return;
    setBusy("generating");
    setReview(null);
    setFailure("");
    try {
      const next = await previewCoverVariants(product?._id, formData());
      await refreshTemplates();
      setReview(next);
    } catch (error) {
      setFailure(error.message);
    } finally {
      setBusy("");
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (!canSave || busy) return;
    const nextErrors = {};
    if (!values.description.trim()) nextErrors.description = "Description is required";
    if (!/^\d+$/.test(values.stock.trim())) nextErrors.stock = "Stock must be a whole number, 0 or more";
    if (!(Number(values.oldRate) > 0)) nextErrors.oldRate = "Old Rate must be more than 0";
    if (!(Number(values.newRate) > 0)) nextErrors.newRate = "Selling Price must be more than 0";
    const validModule = module.validate();
    setErrors(nextErrors);
    if (!validModule || rateError || Object.keys(nextErrors).length) {
      setFailure("Check the product information and pricing fields before saving.");
      return;
    }
    const data = formData();
    Object.entries(values).forEach(([key, value]) => data.append(key, value));
    module.append(data);
    data.append("showInModule", String(module.showInModule));
    data.append("category", "Phone Cover");
    if (canPublish) data.append("coverPreviewToken", review.previewToken);
    setBusy("saving");
    setFailure("");
    try {
      await publishCoverVariants(product?._id, data);
      showToast(product ? "Product updated" : "Product added");
      onDone(module.createsModule);
    } catch (error) {
      setFailure(error.message);
      if (error.status === 409 || error.status === 422) {
        setReview(null);
        await refreshTemplates();
      }
    } finally {
      setBusy("");
    }
  };

  const templateFor = (modelId, current = settings) => {
    const version = current?.approvedTemplates[modelId] || "";
    return { version, url: version ? current.templates[modelId] : "" };
  };
  const openTemplate = async (modelId) => {
    setBusy("template");
    const latest = await refreshTemplates();
    if (latest) setChanging({ modelId, template: templateFor(modelId, latest) });
    setBusy("");
  };
  const approved = ({ modelId, template, templateVersion }) => {
    // Ignore any settings response that started before this approval.
    request.current++;
    setSettings((previous) => ({
      ...previous,
      templates: { ...previous.templates, [modelId]: template },
      approvedTemplates: { ...previous.approvedTemplates, [modelId]: templateVersion },
    }));
    invalidateModels(selectedIds.filter((id) => id !== modelId));
    setChanging(null);
    refreshTemplates();
    showToast("Template approved");
  };

  const modelProblem = (modelId) => {
    if (settings && !templateFor(modelId).version) return "No approved back template. Open Change Template to approve one.";
    return rows.get(modelId)?.error;
  };
  const saveHint = keepPublished ? "You can save these changes with the existing published previews."
    : canPublish ? "All selected previews are ready to save."
    : !primaryId ? "Choose a primary device and model before saving."
    : !artwork || artworkError ? "Upload a valid print design before saving."
    : selectedIds.some((modelId) => modelProblem(modelId)) ? "Fix the model rows with errors or remove the affected preview models before saving."
    : "Generate and review current previews for all selected models before saving.";
  const publishedPreview = (modelId) => !file ? published?.variants.find((variant) => variant.modelId === modelId) : undefined;
  const reviewMain = keepPublished ? publishedPrimary.main.url : primaryPreview?.mainUrl;
  const reviewSide = keepPublished ? publishedPrimary.side?.url : primaryPreview?.sideUrl;

  return (
    <>
      <form onSubmit={save} noValidate className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 className="text-xl font-semibold text-[#4A0E1E]">{product ? "Edit Product" : "Add Product"}</h2>
          <button type="button" onClick={onClose} disabled={Boolean(busy)} className="text-sm font-medium text-gray-600 hover:underline">{product ? "Cancel edit" : "Back to categories"}</button>
        </div>
        <fieldset disabled={Boolean(busy)} className="min-w-0 space-y-5">
          <Section title="Product Information">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Product Name" id={`${id}-name`}>
                <input id={`${id}-name`} className={`${inputCls(false)} bg-gray-50 text-gray-600`} value={values.description.trim()} readOnly />
                <p className="mt-1 text-xs text-gray-600">Uses the description as the product name.</p>
              </Field>
              <Field label="Status" id={`${id}-status`}>
                <select id={`${id}-status`} className={inputCls(false)} value={values.status} onChange={editValue("status")}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
            </div>
            <Field label="Description" id={`${id}-description`} error={errors.description}>
              <textarea id={`${id}-description`} rows={3} className={inputCls(errors.description)} value={values.description} onChange={editValue("description")} />
            </Field>
            <div className="grid gap-4 border-t border-gray-200 pt-4 sm:grid-cols-2">
              <ModuleFields module={module} label="Storefront Module" />
            </div>
          </Section>

          <Section title="Pricing & Stock">
            <div className="grid gap-4 sm:grid-cols-2">
              <PricingFields values={values} errors={errors} rateError={rateError} onChange={editValue} labels={{ oldRate: "Old Rate", newRate: "Selling Price", discount: "Auto Discount (%)" }} />
              <Field label="Stock" id={`${id}-stock`} error={errors.stock}>
                <input id={`${id}-stock`} type="number" min="0" step="1" className={inputCls(errors.stock)} value={values.stock} onChange={editValue("stock")} />
              </Field>
            </div>
          </Section>

          <Section title="Primary Cover">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Primary Device" id={`${id}-primary-device`}>
                <SearchSelect id={`${id}-primary-device`} value={primaryBrand} options={brandOptions} placeholder="Select a device"
                  onChange={(brandId) => { if (brandId !== primaryBrand) { setPrimaryBrand(brandId); selectPrimary(""); } }} />
              </Field>
              <Field label="Primary Model" id={`${id}-primary-model`}>
                <SearchSelect id={`${id}-primary-model`} value={primaryId} options={modelOptions(primaryBrand, settings)} onChange={selectPrimary}
                  placeholder={primaryBrand ? "Search for a model" : "Select a device first"} disabled={!primaryBrand} />
              </Field>
            </div>
            <div className="grid items-start gap-4 rounded-lg border border-gray-200 p-3 sm:grid-cols-[minmax(0,1fr)_6rem]">
              <Field label="Upload Print Design" id={`${id}-artwork`} error={artworkError}>
                <input id={`${id}-artwork`} ref={artworkInput} type="file" accept={fileTypes} aria-describedby={`${id}-artwork-help`}
                  onChange={pickArtwork} className="w-full min-w-0 rounded-lg border border-gray-300 text-sm file:mr-3 file:border-0 file:bg-[#4A0E1E] file:px-3 file:py-2.5 file:text-white" />
                <p id={`${id}-artwork-help`} className="mt-1 text-xs text-gray-600">JPG, PNG or WEBP, at least 800 × 1600 px and up to 10 MB. Artwork is cropped from the center to fit each template’s print area.</p>
                {published && (file || artworkError) && <button type="button" className="mt-2 text-sm underline" onClick={() => {
                  artworkInput.current.value = "";
                  setFile(null);
                  setArtworkError("");
                  setReview(null);
                }}>Use saved artwork</button>}
              </Field>
              {artwork && <img src={artwork} alt={file ? "Uploaded print design" : "Saved print design"} className="h-28 w-24 rounded-lg border border-gray-200 bg-gray-50 object-contain" />}
            </div>
            {settingsError && <div className="flex flex-wrap items-center gap-2">
              <p role="alert" className="text-sm text-red-700">Could not refresh templates. {settingsError}</p>
              <button type="button" className={button} onClick={refreshTemplates}>Retry</button>
            </div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className={panel}>
                <h4 className="text-sm font-semibold text-gray-700">Back Template</h4>
                {primaryLabel && <p className="text-xs text-gray-600">{primaryLabel}</p>}
                {templateFor(primaryId).url ? <CoverImage label={`${primaryLabel} back template`} src={templateFor(primaryId).url} />
                  : <p className={empty}>{!primaryId ? "Select a primary model." : !settings ? "Checking template…" : "No approved back template."}</p>}
                {templateFor(primaryId).version && <p className="text-xs text-green-700">Approved template</p>}
                <button type="button" className={button} disabled={!primaryId || !settings} onClick={() => openTemplate(primaryId)}>Change Template</button>
              </div>
              <div className={panel}>
                <h4 className="text-sm font-semibold text-gray-700">Side View</h4>
                {primaryLabel && <p className="text-xs text-gray-600">{primaryLabel}</p>}
                {currentSide ? <CoverImage label={`${primaryLabel} side template`} src={currentSide} />
                  : <p className={empty}>{primaryId && !settings ? "Checking template…" : "No side template selected. Side View is optional."}</p>}
                {currentSide && <p className="text-xs text-gray-600">{primaryPreview?.sideUrl ? "Side preview ready" : "Side template available"}</p>}
                {primaryPreview?.sideError && <p className="text-xs text-amber-700">{primaryPreview.sideError}</p>}
              </div>
            </div>
            <div className={panel}>
              <h4 className="text-sm font-semibold text-gray-700">Final Primary Preview</h4>
              {primaryPreview?.mainUrl ? (
                <div className={`grid gap-3 ${primaryPreview.sideUrl ? "sm:grid-cols-2" : ""}`}>
                  <CoverImage label={`${primaryLabel} main preview`} src={primaryPreview.mainUrl} />
                  {primaryPreview.sideUrl && <CoverImage label={`${primaryLabel} side preview`} src={primaryPreview.sideUrl} />}
                </div>
              ) : (
                <p className={empty}>{primaryId && artwork ? "Generate the primary preview in Review & Save." : "Choose a model and upload a print design to preview it."}</p>
              )}
              {primaryId && modelProblem(primaryId) && <p role="alert" className="text-sm text-red-700">{modelProblem(primaryId)}</p>}
              {!primaryPreview?.mainUrl && publishedPreview(primaryId)?.main?.url && (
                <div className="max-w-36">
                  <p className="mb-1 text-xs text-gray-600">Published preview</p>
                  <CoverImage compact label={`${primaryLabel} published preview`} src={publishedPreview(primaryId).main.url} />
                </div>
              )}
            </div>
          </Section>

          <Section title="Preview on Other Models">
            <p className="text-sm text-gray-600">Choose the other phone models customers can preview this design on.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Device" id={`${id}-device`}>
                <SearchSelect id={`${id}-device`} value={extraBrand} onChange={setExtraBrand} options={brandOptions} placeholder="Select a device" />
              </Field>
              <Field label="Model" id={`${id}-model`}>
                <SearchSelect id={`${id}-model`} value="" options={extraOptions} onChange={(modelId) => selectExtras([...extraIds, modelId])}
                  placeholder={extraBrand ? "Search and add a model" : "Select a device first"} disabled={!extraBrand} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={button} disabled={!extraOptions.length} onClick={() => selectExtras([...extraIds, ...extraOptions.map(({ value }) => value)])}>Select All</button>
              <button type="button" className={button} disabled={!extraIds.length} onClick={() => selectExtras([])}>Clear</button>
            </div>
            {extraIds.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {extraIds.map((modelId) => {
                  const model = modelLabel(modelId);
                  const template = templateFor(modelId);
                  const preview = rows.get(modelId);
                  const previous = publishedPreview(modelId);
                  const problem = modelProblem(modelId);
                  return (
                    <div key={modelId} className={panel}>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold text-gray-700">{model}</h4>
                        <button type="button" aria-label={`Remove ${model}`} onClick={() => selectExtras(extraIds.filter((id) => id !== modelId))} className="text-xs text-red-700 hover:underline">Remove</button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <p className="mb-1 text-xs text-gray-600">Template thumbnail</p>
                          {template.url ? <CoverImage compact label={`${model} template`} src={template.url} /> : <p className={empty}>{settings ? "No approved template" : "Checking template…"}</p>}
                        </div>
                        <div>
                          <p className="mb-1 text-xs text-gray-600">{preview?.mainUrl || !previous ? "Cover preview" : "Published preview"}</p>
                          {preview?.mainUrl || previous?.main?.url ? <CoverImage compact label={`${model} cover preview`} src={preview?.mainUrl || previous.main.url} /> : <p className={empty}>No cover preview yet.</p>}
                        </div>
                      </div>
                      {problem && <p role="alert" className="text-sm text-red-700">{problem}</p>}
                      {preview?.sideError && <p className="text-xs text-amber-700">{preview.sideError}</p>}
                      <button type="button" className={button} disabled={!settings} onClick={() => openTemplate(modelId)}>Change Template</button>
                    </div>
                  );
                })}
              </div>
            ) : <p className={empty}>No additional models selected.</p>}
          </Section>

          <Section title="Review & Save">
            <div className="grid items-start gap-3 sm:grid-cols-2">
              <div className={panel}>
                <h4 className="text-sm font-semibold text-gray-700">Primary cover summary</h4>
                <p className="text-sm text-gray-600">{primaryLabel || "No primary model selected."}</p>
                {reviewMain && <CoverImage compact label={`${primaryLabel} primary preview`} src={reviewMain} />}
                {reviewSide && <CoverImage compact label={`${primaryLabel} side preview`} src={reviewSide} />}
              </div>
              <div className={panel}>
                <h4 className="text-sm font-semibold text-gray-700">Where this product will appear</h4>
                <p className="break-words text-sm text-gray-600">{module.showInModule ? moduleTitle || "No storefront module selected." : "Device Cover only"}</p>
                {(values.status === "inactive" || product?.hidden) && <p className="text-xs text-gray-600">Product visibility is {product?.hidden ? "Hidden" : "Inactive"}.</p>}
              </div>
            </div>
            <div className={panel}>
              <h4 className="text-sm font-semibold text-gray-700">Extra model previews</h4>
              {keepPublished && extraIds.length ? (
                <p className="text-sm text-gray-600">The published model previews will stay in use.</p>
              ) : extraIds.some((modelId) => rows.get(modelId)?.mainUrl) ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {extraIds.filter((modelId) => rows.get(modelId)?.mainUrl).map((modelId) => (
                    <figure key={modelId}>
                      <CoverImage compact label={`${modelLabel(modelId)} reviewed preview`} src={rows.get(modelId).mainUrl} />
                      <figcaption className="mt-1 text-xs text-gray-600">{modelLabel(modelId)}</figcaption>
                    </figure>
                  ))}
                </div>
              ) : <p className="text-sm text-gray-600">{extraIds.length ? "No extra model previews ready." : "No additional models selected."}</p>}
            </div>
            <p role="status" className="text-sm text-gray-600">{busy === "generating" ? "Generating previews…" : saveHint}</p>
            {failure && <p role="alert" className="text-sm text-red-700">{failure}</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-gray-200 pt-4">
              <button type="button" disabled={!canGenerate} onClick={generate} className={button}>Generate Previews</button>
              <button type="submit" disabled={!canSave || saving} aria-busy={saving}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E8731A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {saving && <span aria-hidden="true" className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />}
                {saving ? "Saving…" : "Save Product"}
              </button>
            </div>
          </Section>
        </fieldset>
      </form>
      {changing && <ChangeCoverTemplate {...changing} artwork={file} productId={product?._id} onApproved={approved}
        onClose={() => { setChanging(null); refreshTemplates(); }} />}
    </>
  );
}
