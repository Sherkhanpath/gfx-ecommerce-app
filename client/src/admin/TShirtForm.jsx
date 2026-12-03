import { useId, useRef, useState } from "react";
import { Field, inputCls, ModuleFields, PricingFields, useProductModule } from "./ProductFormFields.jsx";
import { useToast } from "../components/Toast.jsx";
import { IMAGE_TYPES, imageError, imageUrl } from "../data/productCards.js";
import { TSHIRT_ATTRIBUTES, TSHIRT_CATEGORY, TSHIRT_SIZES } from "../data/productCategories.js";
import { addProduct, previewTShirtImage, updateProduct } from "../services/productService.js";

export default function TShirtForm({ product, modules, onClose, onDone }) {
  const id = useId();
  const showToast = useToast();
  const module = useProductModule(product?.section, modules);
  const [values, setValues] = useState(() => ({
    name: product?.name ?? "",
    description: product?.description ?? "",
    material: product?.material ?? "",
    fit: product?.fit ?? "",
    gender: product?.gender ?? "",
    oldRate: product?.oldRate ?? "",
    newRate: product?.newRate ?? "",
    status: product?.status ?? "active",
  }));
  const [stocks, setStocks] = useState(() => Object.fromEntries(
    (product?.variants || []).map(({ size, stock }) => [size, String(stock)])
  ));
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const previewRequest = useRef(0);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const pictureError = file ? imageError(file) : "";
  const existingImage = imageUrl(product);
  const selectedSizes = TSHIRT_SIZES.filter((size) => Object.hasOwn(stocks, size));

  const clearError = (key) => setErrors((prev) => ({ ...prev, [key]: undefined }));
  const generatePreview = async (picked) => {
    const request = ++previewRequest.current;
    clearError("file");
    if (!picked || imageError(picked)) {
      setPreview(null);
      return;
    }
    setPreview({ loading: true });
    try {
      const result = await previewTShirtImage(picked);
      if (previewRequest.current === request) setPreview(result);
    } catch (ex) {
      if (previewRequest.current === request) setPreview({ error: ex.message || "Could not generate the preview" });
    }
  };
  const set = (key) => (e) => {
    clearError(key);
    setValues((prev) => ({ ...prev, [key]: e.target.value }));
  };
  const toggleSize = (size, selected) => {
    clearError("sizes");
    clearError(size);
    setStocks((prev) => {
      const next = { ...prev };
      if (selected) next[size] = "0";
      else delete next[size];
      return next;
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const issues = {};
    if (!values.name.trim()) issues.name = "Product name is required";
    if (!values.description.trim()) issues.description = "Description is required";
    if (!file && !existingImage) issues.file = "Upload a product image";
    if (file && !preview?.previewToken) issues.file = pictureError || "Generate and review the preview before saving";
    if (!selectedSizes.length) issues.sizes = "Select at least one size";
    for (const { key, label, options } of TSHIRT_ATTRIBUTES) {
      if (!options.includes(values[key])) issues[key] = `Select a ${label.toLowerCase()}`;
    }
    for (const size of selectedSizes) {
      if (!/^\d+$/.test(stocks[size]) || !Number.isSafeInteger(Number(stocks[size]))) {
        issues[size] = "Enter a whole number, 0 or more";
      }
    }
    const oldRate = Number(values.oldRate);
    const newRate = Number(values.newRate);
    if (!Number.isFinite(oldRate) || oldRate <= 0) issues.oldRate = "Old rate must be more than 0";
    if (!Number.isFinite(newRate) || newRate <= 0) issues.newRate = "New rate must be more than 0";
    else if (newRate >= oldRate) issues.newRate = "New rate must be lower than Old rate";
    const validModule = module.validate();
    setErrors(issues);
    if (!validModule || Object.keys(issues).length) return;

    const data = new FormData();
    for (const [key, value] of Object.entries(values)) data.append(key, String(value).trim());
    data.append("category", TSHIRT_CATEGORY);
    data.append("variants", JSON.stringify(selectedSizes.map((size) => ({ size, stock: Number(stocks[size]) }))));
    module.append(data);
    if (file) {
      data.append("image", file);
      data.append("previewToken", preview.previewToken);
    }

    setSaving(true);
    try {
      if (product) await updateProduct(product._id, data);
      else await addProduct(data);
      showToast(product ? "Product updated" : "Product added");
      onDone(module.createsModule);
    } catch (ex) {
      if (!ex.handled) showToast(ex.message || "Something went wrong", "error");
      if (file && ex.status === 409) setPreview({ error: ex.message });
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-lg bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#4A0E1E]">{product ? "Edit T-Shirt" : "Add T-Shirt"}</h2>
        <button type="button" onClick={onClose} disabled={saving} className="text-sm text-gray-500 hover:underline">
          {product ? "Cancel edit" : "Back to categories"}
        </button>
      </div>
      <div className="grid gap-4 rounded-lg border border-gray-200 p-4 sm:grid-cols-2">
        <div className="min-w-0">
          <Field id={`${id}-image`} label="Product image" error={pictureError || preview?.error || errors.file}>
            <input
              id={`${id}-image`}
              type="file"
              accept={IMAGE_TYPES.join(",")}
              disabled={saving}
              className={inputCls(pictureError || preview?.error || errors.file)}
              onChange={(e) => {
                const picked = e.target.files[0] || null;
                setFile(picked);
                generatePreview(picked);
              }}
            />
          </Field>
          <p className="mt-2 text-xs text-gray-500">Upload a JPG, PNG or WebP up to 5 MB to preview it on the shirt.</p>
          {preview?.error && (
            <button type="button" onClick={() => generatePreview(file)} className="mt-2 text-sm font-semibold text-[#4A0E1E] underline">
              Regenerate preview
            </button>
          )}
        </div>
        <div aria-live="polite" className="m-auto w-full max-w-xs">
          {preview?.loading ? (
            <p className="rounded-lg bg-gray-50 p-4 text-center text-sm text-gray-600">Generating T-Shirt preview…</p>
          ) : (preview?.previewUrl || existingImage) && (
            <figure>
              <img
                src={preview?.previewUrl || existingImage}
                alt={preview?.previewUrl ? "Unsaved T-Shirt mockup" : "Saved product image"}
                className="aspect-[3/4] w-full rounded-lg bg-gray-50 object-contain"
              />
              <figcaption className="mt-2 text-center text-sm font-medium text-[#4A0E1E]">
                {preview?.previewUrl ? "Admin preview · Unsaved" : product?.mockup ? "Saved T-Shirt mockup" : "Current product image"}
              </figcaption>
            </figure>
          )}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-name`} label="Product name" error={errors.name}>
          <input id={`${id}-name`} className={inputCls(errors.name)} value={values.name} onChange={set("name")} />
        </Field>
        <div className="sm:col-span-2">
          <Field id={`${id}-description`} label="Description" error={errors.description}>
            <textarea id={`${id}-description`} rows={3} className={inputCls(errors.description)} value={values.description} onChange={set("description")} />
          </Field>
        </div>
        {TSHIRT_ATTRIBUTES.map(({ key, label, options }) => (
          <Field key={key} id={`${id}-${key}`} label={label} error={errors[key]}>
            <select id={`${id}-${key}`} className={inputCls(errors[key])} value={values[key]} onChange={set(key)}>
              <option value="">Select {label.toLowerCase()}</option>
              {options.map((option) => <option key={option}>{option}</option>)}
            </select>
          </Field>
        ))}
        <Field id={`${id}-status`} label="Status">
          <select id={`${id}-status`} className={inputCls(false)} value={values.status} onChange={set("status")}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
      </div>
      <fieldset className="space-y-3 rounded-lg border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Sizes and stock</legend>
        <div className="flex flex-wrap gap-2">
          {TSHIRT_SIZES.map((size) => (
            <label key={size} className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm">
              <input type="checkbox" checked={Object.hasOwn(stocks, size)} onChange={(e) => toggleSize(size, e.target.checked)} />
              {size}
            </label>
          ))}
        </div>
        {errors.sizes && <p className="text-xs text-red-600">{errors.sizes}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {selectedSizes.map((size) => (
            <Field key={size} id={`${id}-stock-${size}`} label={`Stock for ${size}`} error={errors[size]}>
              <input
                id={`${id}-stock-${size}`}
                type="number"
                min="0"
                step="1"
                className={inputCls(errors[size])}
                value={stocks[size]}
                onChange={(e) => { clearError(size); setStocks({ ...stocks, [size]: e.target.value }); }}
              />
              {stocks[size] !== "" && !errors[size] && Number(stocks[size]) >= 0 && (
                <p className="mt-1 text-xs text-gray-600">{Number(stocks[size]) > 0 ? "In stock" : "Out of stock"}</p>
              )}
            </Field>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <PricingFields values={values} errors={errors} onChange={set} />
        <ModuleFields module={module} />
      </div>
      <button type="submit" disabled={saving || preview?.loading} className="rounded-lg bg-[#E8731A] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
        {saving ? "Saving..." : values.status === "active" && !product?.hidden ? "Save & publish" : "Save"}
      </button>
    </form>
  );
}
