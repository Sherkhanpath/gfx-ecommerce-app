import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import { checkImage, prepareCoverArtwork, templateShapeError } from "../data/imageCheck.js";
import SearchSelect from "../components/SearchSelect.jsx";
import CoverArt, { useOutlineMask } from "../components/CoverArt.jsx";
import { getAdminDevice, removeSideTemplate, saveSideTemplate, saveTemplate } from "../services/coverService.js";
import cleanTemplate from "../data/cleanTemplate.js";
import { cloudinaryUrl } from "../utils/cloudinaryUrl.js";
import { generatedTemplate, generatedTemplateFile } from "../data/phoneTemplate.js";
import { generateSideFile } from "../data/phoneSide.js";
import { BRAND_MODELS, brandOfModel, findBrand, modelLabel } from "../data/devices.js";
import { SECTION_LIST, calcDiscount, imageUrl, isHidden, sectionKey, sectionTitle } from "../data/productCards.js";
import { formatPrice } from "../data/products.js";
import { addProduct, deleteProduct, toggleVisibility, updateProduct } from "../services/productService.js";
import useProducts from "../hooks/useProducts.js";
import useModules from "../hooks/useModules.js";
import { useToast } from "../components/Toast.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { ErrorState } from "../components/SectionState.jsx";
import BannersTab from "../admin/BannersTab.jsx";
import ReelsTab from "../admin/ReelsTab.jsx";
import DeviceCoversTab from "../admin/DeviceCoversTab.jsx";
import SectionsTab from "../admin/SectionsTab.jsx";
import GroupedProducts from "../admin/GroupedProducts.jsx";

// Product sections plus the Banners and Instagram Reels tabs
const ADD_KEY = "add"; // the one Add Product form + the list of all products
const ALL_KEY = "all"; // every product of every section
const BANNERS_KEY = "banners";
const REELS_KEY = "reels";
const DEVICE_KEY = "deviceCovers";
const SECTIONS_KEY = "sections"; // admin "Customize" page (order, Visible / Hidden, titles, product limit)
const TABS = [{ key: ADD_KEY, title: "Add Product" }, { key: ALL_KEY, title: "All Products" }, ...SECTION_LIST, { key: BANNERS_KEY, title: "Banners" }, { key: REELS_KEY, title: "Instagram Reels" }, { key: DEVICE_KEY, title: "Device Covers" }];

const EMPTY = { description: "", section: "", oldRate: "", newRate: "", stock: "0", status: "active" };

// Checkered background behind the cover preview (shows the transparent print area)
const checkered = {
  backgroundImage: "linear-gradient(45deg,#ccc 25%,transparent 25%),linear-gradient(-45deg,#ccc 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#ccc 75%),linear-gradient(-45deg,transparent 75%,#ccc 75%)",
  backgroundSize: "16px 16px",
  backgroundPosition: "0 0,0 8px,8px -8px,-8px 0",
  backgroundColor: "#fff",
};

const inputCls = (err) =>
  `w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]/40 ${
    err ? "border-red-500" : "border-gray-300"
  }`;

function Field({ label, error, children }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

// width x height of an image url (null until loaded)
function useImageSize(url) {
  const [size, setSize] = useState(null);
  useEffect(() => {
    setSize(null);
    if (!url) return;
    let live = true;
    const img = new Image();
    img.onload = () => live && setSize({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = url;
    return () => {
      live = false;
    };
  }, [url]);
  return size;
}

// Large view of one model: the design inside the cover, with the template and design sizes
function CoverZoom({ label, image, template, mask, onClose }) {
  const tSize = useImageSize(template);
  const dSize = useImageSize(image);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`${label} preview`} className="max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-[#4A0E1E]">{label}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full bg-gray-100 p-1.5 hover:bg-gray-200"><X size={18} /></button>
        </div>
        <div className="mx-auto mt-3 max-w-[16rem] overflow-hidden rounded-lg border border-gray-200" style={checkered}>
          {image ? <CoverArt image={image} template={template} mask={mask} /> : <img src={cloudinaryUrl(template, 800)} alt={`${label} template`} width={800} height={1600} decoding="async" className="w-full" />}
        </div>
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-gray-500">Template size</dt><dd className="font-medium">{tSize ? `${tSize.w} x ${tSize.h} px` : "..."}</dd></div>
          <div className="flex justify-between"><dt className="text-gray-500">Design added</dt><dd className="font-medium">{image ? (dSize ? `${dSize.w} x ${dSize.h} px` : "...") : "Not added yet"}</dd></div>
        </dl>
        <button type="button" onClick={onClose} className="mt-4 w-full rounded-lg bg-[#4A0E1E] py-2 text-sm font-semibold text-white hover:opacity-90">Close</button>
      </div>
    </div>,
    document.body
  );
}

// One selected model: its own template, with the uploaded design inside once a file is chosen
function ModelPreview({ label, image, template: saved, fallback, onRemove, onUpload, onGenerate, busy }) {
  const template = saved || fallback || ""; // shown: the saved one, else the model's own generated one
  const mask = useOutlineMask(template);
  const [zoom, setZoom] = useState(false);
  return (
    <div className="w-28 shrink-0 text-center">
      {zoom && template && <CoverZoom label={label} image={image} template={template} mask={mask} onClose={() => setZoom(false)} />}
      <div className="relative flex h-48 items-center justify-center overflow-hidden rounded-lg border border-gray-300" style={checkered}>
        {template && image ? (
          <div className="w-full p-0.5"><CoverArt image={image} template={template} mask={mask} /></div>
        ) : template ? (
          <img src={cloudinaryUrl(template, 400)} alt={`${label} template`} width={400} height={800} loading="lazy" decoding="async" className="h-full w-full object-contain" />
        ) : (
          <span className="px-1 text-[11px] text-gray-500">No template</span>
        )}
        {template && (
          <button type="button" aria-label={`Open ${label} preview`} title="Click to view larger" onClick={() => setZoom(true)} className="absolute inset-0 cursor-zoom-in" />
        )}
        <button type="button" aria-label={`Remove ${label}`} onClick={onRemove} className="absolute right-1 top-1 z-10 rounded-full bg-white/90 px-1.5 text-xs shadow hover:bg-white">x</button>
      </div>
      <p className="mt-1 text-xs font-medium leading-tight">{label}</p>
      {!saved && fallback && <p className="text-[10px] text-gray-500">Auto template (not saved)</p>}
      {onUpload && (
        <label className={`mt-1 inline-block cursor-pointer rounded border border-gray-300 px-2 py-0.5 text-[11px] font-medium hover:bg-gray-100 ${busy ? "pointer-events-none opacity-50" : ""}`}>
          {busy ? "Saving..." : saved ? "Replace template" : "Upload template"}
          <input type="file" accept=".png,image/png" className="hidden" onChange={onUpload} />
        </label>
      )}
      {onGenerate && !saved && (
        <button type="button" disabled={busy} onClick={onGenerate} className="mt-1 block w-full rounded border border-[#4A0E1E] px-2 py-0.5 text-[11px] font-medium text-[#4A0E1E] hover:bg-[#4A0E1E] hover:text-white disabled:opacity-50">
          Auto-generate
        </button>
      )}
    </div>
  );
}

// One of the 2 fixed picture cards (Back, Side): preview + Generate + Replace
function ViewCard({ label, model, children, busy, onGenerate, onReplace, replaceLabel = "Replace", zoom }) {
  const [open, setOpen] = useState(false); // click the picture: larger popup (same as the model template preview)
  return (
    <div className="w-36 shrink-0 text-center">
      {open && zoom && zoom(() => setOpen(false))}
      <div className="relative flex h-48 items-center justify-center overflow-hidden rounded-lg border border-gray-300 bg-gray-50">
        {children}
        {zoom && (
          <button type="button" aria-label={`Open ${label} preview`} title="Click to view larger" onClick={() => setOpen(true)} className="absolute inset-0 cursor-zoom-in" />
        )}
      </div>
      <p className="mt-1 text-xs font-medium">{label}</p>
      {model && <p className="text-[11px] leading-tight text-gray-500">{model}</p>}
      <div className="mt-1 flex justify-center gap-1">
        <button type="button" disabled={busy} onClick={onGenerate} className="rounded border border-[#4A0E1E] px-2 py-0.5 text-[11px] font-medium text-[#4A0E1E] hover:bg-[#4A0E1E] hover:text-white disabled:opacity-50">
          {busy ? "..." : "Generate"}
        </button>
        <label className={`cursor-pointer rounded border border-gray-300 px-2 py-0.5 text-[11px] font-medium hover:bg-gray-100 ${busy ? "pointer-events-none opacity-50" : ""}`}>
          {replaceLabel}
          <input type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" className="hidden" onChange={onReplace} />
        </label>
      </div>
    </div>
  );
}

// Larger view of one picture (Side), styled like CoverZoom
function ImageZoom({ label, src, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`${label} preview`} className="max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-[#4A0E1E]">{label}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full bg-gray-100 p-1.5 hover:bg-gray-200"><X size={18} /></button>
        </div>
        <div className="mx-auto mt-3 max-w-[16rem] overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
          <img src={src} alt={label} className="w-full" />
        </div>
        <button type="button" onClick={onClose} className="mt-4 w-full rounded-lg bg-[#4A0E1E] py-2 text-sm font-semibold text-white hover:opacity-90">Close</button>
      </div>
    </div>,
    document.body
  );
}

// Back view = the design inside the model's template (shown automatically); its Replace changes the design picture
function BackCard({ image, template, model, busy, onGenerate, onReplace }) {
  const mask = useOutlineMask(template);
  const { t } = useLanguage();
  const label = t("Back (cover)");
  return (
    <ViewCard
      label={label}
      model={model}
      busy={busy}
      onGenerate={onGenerate}
      onReplace={onReplace}
      replaceLabel={t("Replace")}
      zoom={template ? (close) => <CoverZoom label={label} image={image} template={template} mask={mask} onClose={close} /> : undefined}
    >
      {template && image ? (
        <div className="w-full p-0.5"><CoverArt image={image} template={template} mask={mask} /></div>
      ) : template ? (
        <img src={template} alt="Back template" className="h-full w-full object-contain" />
      ) : null}
    </ViewCard>
  );
}

// Add / edit form. `product` is set when editing. `onDone` closes the form and reloads the list.
function ProductForm({ onClose, onDone, product, modules = [] }) {
  const showToast = useToast();
  const { t } = useLanguage();
  // "Show in Module": No = pick an existing module; Yes = type a new module name (created on Save, then listed in the dropdown)
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState("");
  const newTitle = newName.trim().replace(/\s+/g, " ");
  const allModules = [...SECTION_LIST, ...modules];
  const sameAsExisting = allModules.find((s) => s.title.toLowerCase() === newTitle.toLowerCase());
  const NEW_VALUE = "__new";
  const [v, setV] = useState(
    product
      ? {
          description: product.description || product.name || "",
          section: sectionKey(product.section),
          oldRate: String(product.oldRate),
          newRate: String(product.newRate),
          stock: String(product.countInStock ?? 0),
          status: product.status === "inactive" ? "inactive" : "active",
        }
      : EMPTY
  );
  // Device + Model dropdowns (products saved before this field existed start empty)
  // One product can be a cover for many models: modelIds is the list. The Device dropdown only picks which models to add from.
  const startModels = product?.modelIds?.length ? product.modelIds : product?.modelId ? [product.modelId] : [];
  const [modelIds, setModelIds] = useState(startModels);
  const [brandId, setBrandId] = useState(product?.brand || brandOfModel(startModels[0])?.id || "");
  const coverInput = useRef(null); // the "Cover design image" file field
  const coverPick = useRef(0);
  const [coverBusy, setCoverBusy] = useState(false);
  const [file, setFile] = useState(null); // the fitted cover artwork
  const [preview, setPreview] = useState(product ? imageUrl(product) : ""); // existing image while editing
  const [errors, setErrors] = useState({});
  const [warnings, setWarnings] = useState([]); // soft notes about the chosen design image
  const [saving, setSaving] = useState(false);
  // Side view: a generated or uploaded File (preview via object URL), else the saved picture when editing.
  // sideSource remembers where the File came from: only a generated one is redrawn when the design or device changes.
  const [sideFile, setSideFile] = useState(null);
  const [sideSource, setSideSource] = useState(product?.images?.side?.source || ""); // "generated" | "uploaded"
  const [sideBusy, setSideBusy] = useState(false);
  const [sideUrl, setSideUrl] = useState("");
  // Real side-view pictures uploaded by the admin, per brand kind: { apple, samsung, generic: url }
  const [sideTemplates, setSideTemplates] = useState({});
  const sideKind = (id) => (brandOfModel(id)?.id === "apple" ? "apple" : brandOfModel(id)?.id === "samsung" ? "samsung" : "generic");
  const sideTplUrl = modelIds[0] ? sideTemplates[sideKind(modelIds[0])] || sideTemplates.generic || "" : ""; // brand picture, else the generic one
  const [templates, setTemplates] = useState({});
  const backTemplateUrl = templates[modelIds[0]];
  const sideRun = useRef(0);
  useEffect(() => {
    if (!sideFile) return setSideUrl("");
    const u = URL.createObjectURL(sideFile);
    setSideUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [sideFile]);
  const sideSrc = sideUrl || imageUrl({ image: product?.images?.side });
  const generateSide = async () => {
    if (!modelIds[0]) return;
    const run = ++sideRun.current;
    setSideBusy(true);
    try {
      const f = await generateSideFile(modelIds[0], file || (product ? imageUrl(product) : ""), backTemplateUrl || generatedTemplate(modelIds[0]), sideTplUrl);
      if (run === sideRun.current) {
        setSideFile(f);
        setSideSource("generated");
      }
    } catch (ex) {
      if (run === sideRun.current) showToast(ex.message || "Something went wrong", "error");
    }
    if (run === sideRun.current) setSideBusy(false);
  };
  const replaceSide = async (e) => {
    const input = e.target;
    const f = input.files[0];
    input.value = "";
    if (!f) return;
    const bad = await checkImage(f);
    if (bad) return showToast(bad, "error");
    sideRun.current++; // cancels a drawing still in progress
    setSideBusy(false);
    setSideFile(f);
    setSideSource("uploaded");
  };
  // The design image or the device changed: draw the Side view when the design is first added, redraw it if it was generated
  useEffect(() => {
    if (!modelIds[0]) {
      sideRun.current++;
      setSideBusy(false);
      return;
    }
    if (sideSource === "uploaded") return;
    if (file || sideSource === "generated") generateSide();
  }, [file, modelIds[0], backTemplateUrl, sideTplUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    getAdminDevice().then((d) => (setTemplates(d.templates || {}), setSideTemplates(d.sideTemplates || {}))).catch(() => {});
  }, []);

  // A model without a template: upload one (PNG, up to 3 MB) right here. It is saved for the model and,
  // when "apply to others" is on, for the other selected models that have none yet.
  // Off by default: every model has its own phone shape (size, camera, buttons), so one file must not be copied to others
  const [applyAll, setApplyAll] = useState(false);
  const [tplBusy, setTplBusy] = useState(false);
  const uploadTemplate = (id) => async (e) => {
    const picked = e.target.files[0];
    e.target.value = "";
    if (!picked) return;
    const bad = await checkImage(picked, { pngOnly: true, maxBytes: 3 * 1024 * 1024 });
    if (bad) return showToast(bad, "error");
    const badShape = await templateShapeError(picked);
    if (badShape) return showToast(badShape, "error");
    // Replacing a saved template changes it for every product of this model: ask first
    if (templates[id] && !window.confirm(`Replace the saved template for ${modelLabel(id)}? It changes the phone shape for every product of this model.`)) return;
    // A template with the transparency checkerboard painted in would hide the design: make it truly transparent
    const f = await cleanTemplate(picked);
    if (f !== picked) showToast("Checkerboard background removed from the template");
    // Replacing an existing template only ever changes that one model
    const targets = applyAll && !templates[id] ? modelIds.filter((m) => m === id || !templates[m]) : [id];
    setTplBusy(true);
    try {
      const saved = {};
      for (const m of targets) saved[m] = (await saveTemplate(m, f)).template;
      setTemplates((t) => ({ ...t, ...saved }));
      showToast(targets.length > 1 ? `Template saved for ${targets.length} models` : "Template saved");
    } catch (ex) {
      if (!ex.handled) showToast(ex.message || "Something went wrong", "error");
    }
    setTplBusy(false);
  };

  // Upload (or replace) the real side-view picture for iPhone / Samsung / generic: PNG, up to 3 MB
  const uploadSideTemplate = (kind) => async (e) => {
    const picked = e.target.files[0];
    e.target.value = "";
    if (!picked) return;
    const bad = await checkImage(picked, { pngOnly: true, maxBytes: 3 * 1024 * 1024 });
    if (bad) return showToast(bad, "error");
    setTplBusy(true);
    try {
      const saved = await saveSideTemplate(kind, picked);
      setSideTemplates((t) => ({ ...t, [kind]: saved.template }));
      showToast("Side template saved");
    } catch (ex) {
      if (!ex.handled) showToast(ex.message || "Something went wrong", "error");
    }
    setTplBusy(false);
  };
  const deleteSideTemplate = async (kind) => {
    if (!window.confirm("Remove this side template? The drawn Side is used again.")) return;
    try {
      await removeSideTemplate(kind);
      setSideTemplates((t) => ({ ...t, [kind]: "" }));
    } catch (ex) {
      if (!ex.handled) showToast(ex.message || "Something went wrong", "error");
    }
  };

  // Models whose template the admin has revealed with the Generate button (editing: already revealed)
  const [ready, setReady] = useState(() => new Set(startModels));
  const pending = modelIds.filter((id) => !ready.has(id));
  const generateTemplates = async () => {
    await generateFor(pending); // saves a template only for models that have none; saved ones are just shown
    setReady((r) => new Set([...r, ...pending]));
  };

  // Builds and saves a template for each model that has none yet (own size, camera, flash and buttons)
  const generateFor = async (all) => {
    const ids = all.filter((m) => !templates[m]); // one time only: a model that has a template is never overwritten
    if (!ids.length) return;
    setTplBusy(true);
    try {
      const saved = {};
      for (const m of ids) saved[m] = (await saveTemplate(m, await generatedTemplateFile(m))).template;
      setTemplates((t) => ({ ...t, ...saved }));
      showToast(ids.length > 1 ? `Generated a different template for ${ids.length} models` : "Template generated");
    } catch (ex) {
      if (!ex.handled) showToast(ex.message || "Something went wrong", "error");
    }
    setTplBusy(false);
  };

  // Device dropdown options: every device with how many of its models have a template
  const brandOptions = BRAND_MODELS.map((b) => ({
    value: b.id,
    label: b.name,
    note: `(${b.models.filter((m) => templates[m.id]).length}/${b.models.length} templates)`,
  }));
  const brand = findBrand(brandId);
  const addModel = (id) => {
    if (!id) return;
    setErrors((er) => ({ ...er, device: undefined }));
    setModelIds((m) => (m.includes(id) ? m : [...m, id]));
  };
  // Adds every model of the chosen device
  const addAllOfDevice = () => {
    if (!brand) return;
    setErrors((er) => ({ ...er, device: undefined }));
    setModelIds((m) => [...new Set([...m, ...brand.models.map((x) => x.id)])]);
  };

  // Preview the chosen file; free the object URL on cleanup
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Preview only: the server calculates the real discount
  const discount = calcDiscount(v.oldRate, v.newRate);
  const rateError =
    v.oldRate !== "" && v.newRate !== "" && !(Number(v.newRate) < Number(v.oldRate))
      ? "New rate must be lower than Old rate"
      : "";

  const set = (key) => (e) => {
    setErrors((er) => ({ ...er, [key]: undefined }));
    setV((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const pickFile = async (e) => {
    const input = e.target;
    const picked = input.files[0];
    if (!picked) return;
    const pick = ++coverPick.current;
    setCoverBusy(true);
    const artwork = await prepareCoverArtwork(picked);
    if (pick !== coverPick.current) return;
    setCoverBusy(false);
    if (artwork.error) {
      input.value = "";
      if (coverInput.current) coverInput.current.value = "";
      setFile(null);
      setWarnings([]);
      setPreview(product ? imageUrl(product) : "");
      return setErrors((er) => ({ ...er, file: artwork.error }));
    }
    setFile(artwork.file);
    setWarnings(artwork.warnings);
    setErrors((er) => ({ ...er, file: undefined }));
    // Replace on the Back card: keep the "Cover design image" field showing the same file
    if (coverInput.current && input !== coverInput.current) {
      try {
        const dt = new DataTransfer();
        dt.items.add(picked);
        coverInput.current.files = dt.files;
      } catch {
        /* the field only shows a name; ignore */
      }
    }
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (saving || sideBusy || coverBusy) return;
    const er = {};
    if (!v.description.trim()) er.description = "Description is required";
    if (!/^\d+$/.test(String(v.stock).trim())) er.stock = "Stock must be a whole number, 0 or more";
    if (!modelIds.length) er.device = "Select at least one model";
    if (showNew && !newTitle) er.newName = "Enter the module name";
    if (!showNew && !v.section) er.section = "Select a module";
    if (v.oldRate === "") er.oldRate = "Enter the old rate";
    else if (!(Number(v.oldRate) > 0)) er.oldRate = "Old rate must be more than 0";
    if (v.newRate === "") er.newRate = "Enter the new rate";
    else if (!(Number(v.newRate) > 0)) er.newRate = "New rate must be more than 0";
    else if (rateError) er.newRate = rateError;
    if (!file && !product) er.file = pending.length ? "Generate a template first, then upload the cover design image." : "Upload the cover design image.";
    setErrors(er);
    if (Object.keys(er).length) return;

    // FormData with the real File (the browser sets Content-Type). No image field = keep the current one.
    const fd = new FormData();
    fd.append("description", v.description.trim());
    fd.append("stock", v.stock);
    fd.append("status", v.status);
    fd.append("modelIds", JSON.stringify(modelIds)); // device text and brand are worked out on the server
    if (showNew && newTitle && !sameAsExisting) fd.append("newModule", newTitle); // server creates it and uses it
    fd.append("section", showNew && newTitle ? (sameAsExisting ? sameAsExisting.key : NEW_VALUE) : v.section);
    fd.append("oldRate", v.oldRate);
    fd.append("newRate", v.newRate);
    if (file) fd.append("image", file);
    if (sideFile) {
      fd.append("sideImage", sideFile);
      fd.append("sideSource", sideSource);
    }

    setSaving(true);
    try {
      if (product) await updateProduct(product._id, fd);
      else await addProduct(fd);
      showToast(product ? "Product updated" : "Product added");
      onDone(showNew && newTitle && !sameAsExisting);
    } catch (ex) {
      if (!ex.handled) showToast(ex.message || "Something went wrong", "error");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-lg bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-[#4A0E1E]">{product ? "Edit Product" : "Add Product"}</h2>
        {product && (
          <button type="button" onClick={onClose} disabled={saving} className="text-sm text-gray-500 hover:underline">
            Cancel edit
          </button>
        )}
      </div>

      {/* Part 1: the product details */}
      <div className="grid gap-4 sm:grid-cols-2">
        {product?.sku && (
          <Field label="SKU">
            <input readOnly tabIndex={-1} value={product.sku} className="w-full cursor-not-allowed rounded-lg border border-gray-300 bg-gray-100 px-3 py-2.5 text-sm text-gray-700 outline-none" />
          </Field>
        )}
        <Field label="Description" error={errors.description}>
          <textarea rows={3} className={inputCls(errors.description)} value={v.description} onChange={set("description")} />
        </Field>
        <Field label="Module" error={errors.section}>
          <select
            className={inputCls(errors.section)}
            value={showNew && newTitle ? (sameAsExisting ? sameAsExisting.key : NEW_VALUE) : v.section}
            onChange={(e) => {
              if (showNew) { setShowNew(false); setNewName(""); }
              set("section")(e);
            }}
          >
            <option value="">Select a module</option>
            {allModules.map((s) => (
              <option key={s.key} value={s.key}>{s.title}</option>
            ))}
            {showNew && newTitle && !sameAsExisting && <option value={NEW_VALUE}>{newTitle}</option>}
          </select>
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="mt-2 rounded-lg border border-[#4A0E1E] px-3 py-1.5 text-xs font-semibold text-[#4A0E1E] hover:bg-[#4A0E1E] hover:text-white"
          >
            + Create New Section
          </button>
        </Field>
        <div>
          <span className="mb-1 block text-sm font-medium text-gray-700">Show in Module</span>
          <div className="flex gap-5 py-2 text-sm">
            {[["No", false], ["Yes", true]].map(([label, val]) => (
              <label key={label} className="flex items-center gap-1.5">
                <input
                  type="radio"
                  name="showInModule"
                  checked={showNew === val}
                  onChange={() => { setShowNew(val); if (!val) setNewName(""); setErrors((er) => ({ ...er, newName: undefined })); }}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
        {showNew && (
          <Field label="Module heading / name" error={errors.newName}>
            <input
              className={inputCls(errors.newName)}
              value={newName}
              maxLength={60}
              placeholder="e.g. New Arrivals"
              autoFocus
              onChange={(e) => { setNewName(e.target.value); setErrors((er) => ({ ...er, newName: undefined, section: undefined })); }}
            />
            <p className="mt-1 text-xs text-gray-500">This name is added to the Module dropdown, saved with the product, and shown as a new module on the user side.</p>
          </Field>
        )}
        <Field label="Old rate" error={errors.oldRate}>
          <input type="number" min="0" className={inputCls(errors.oldRate)} value={v.oldRate} onChange={set("oldRate")} />
        </Field>
        <Field label="New rate" error={errors.newRate || rateError}>
          <input type="number" min="0" className={inputCls(errors.newRate || rateError)} value={v.newRate} onChange={set("newRate")} />
        </Field>
        <Field label="Discount (%)">
          <input
            readOnly
            tabIndex={-1}
            value={discount === "" ? "" : `${discount}`}
            placeholder="Auto"
            className="w-full cursor-not-allowed rounded-lg border border-gray-300 bg-gray-100 px-3 py-2.5 text-sm text-gray-700 outline-none"
          />
        </Field>
        <Field label="Stock" error={errors.stock}>
          <input type="number" min="0" step="1" className={inputCls(errors.stock)} value={v.stock} onChange={set("stock")} />
        </Field>
        <Field label="Status">
          <select className={inputCls(false)} value={v.status} onChange={set("status")}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
      </div>

      {/* Part 2: device -> models (one or many) -> each model's template -> the design image */}
      <div className="space-y-4 rounded-lg border border-gray-200 p-4">
        <Field label="Device" error={errors.device}>
          <SearchSelect
            ariaLabel="Device"
            value={brandId}
            onChange={(b) => (setErrors((er) => ({ ...er, device: undefined })), setBrandId(b))}
            options={brandOptions}
            placeholder="Select a device"
          />
        </Field>

        {/* The Model dropdown appears after a device is chosen. Each pick adds a model; pick as many as you need. */}
        {brand && (
          <Field label="Model">
            <SearchSelect
              ariaLabel="Model"
              value=""
              onChange={addModel}
              options={brand.models.map((m) => ({ value: m.id, label: m.name, note: templates[m.id] ? "(Template added)" : "(No template)" }))}
              placeholder="Search and add a model"
            />
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
              <button type="button" onClick={addAllOfDevice} className="rounded-full border border-gray-300 px-3 py-1 font-medium hover:bg-gray-100">
                Select all models of this device
              </button>
              {modelIds.length > 0 && (
                <button type="button" onClick={() => setModelIds([])} className="text-red-600 hover:underline">Clear</button>
              )}
            </div>
          </Field>
        )}
        {product && !product.modelId && !modelIds.length && product.device && <p className="text-xs text-gray-500">Current device: {product.device}</p>}

        {modelIds.length > 0 && (
          <div className="space-y-4">
            <p className="text-sm font-medium text-gray-700">
              Selected models ({modelIds.length}): the same product shows under each one, with that model's own template
            </p>
            {pending.length > 0 && (
              <button type="button" disabled={tplBusy} onClick={generateTemplates} className="rounded-lg bg-[#E8731A] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
                {tplBusy ? "Generating..." : `Generate template${pending.length > 1 ? "s" : ""} (${pending.length})`}
              </button>
            )}
            {pending.length > 0 && errors.file && <p className="text-xs text-red-600">{errors.file}</p>}
            <div className="flex gap-3 overflow-x-auto pb-2">
              {modelIds.filter((id) => ready.has(id)).map((id) => (
                <ModelPreview
                  key={id}
                  label={modelLabel(id)}
                  image={file || product ? preview : ""}
                  template={templates[id] || ""}
                  fallback={generatedTemplate(id)}
                  onUpload={uploadTemplate(id)}
                  onGenerate={() => generateFor([id])}
                  busy={tplBusy}
                  onRemove={() => setModelIds((m) => m.filter((x) => x !== id))}
                />
              ))}
            </div>

            {modelIds.some((id) => ready.has(id) && !templates[id]) && (
              <button type="button" disabled={tplBusy} onClick={() => generateFor(modelIds)} className="rounded-lg bg-[#4A0E1E] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50">
                {tplBusy ? "Saving..." : `Auto-generate a template for the ${modelIds.filter((id) => !templates[id]).length} model(s) without one`}
              </button>
            )}

            {modelIds.some((id) => !templates[id]) && (
              <label className="flex items-center gap-2 text-xs text-gray-700">
                <input type="checkbox" checked={applyAll} onChange={(e) => setApplyAll(e.target.checked)} />
                Use the same file for the other selected models that have no template (only if their phones are identical)
              </label>
            )}

            {pending.length === 0 && <Field label={t("Cover design image")} error={errors.file && t(errors.file)}>
              <input
                type="file"
                ref={coverInput}
                accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                onChange={pickFile}
                className={`w-full rounded-lg border text-sm file:mr-3 file:border-0 file:bg-[#4A0E1E] file:px-3 file:py-2.5 file:text-white ${
                  errors.file ? "border-red-500" : "border-gray-300"
                }`}
              />
              <p className="mt-1 text-xs text-gray-500">{t("JPG, PNG or WEBP, at least 800 × 1600 px. The image is resized and cropped from the center to fit the 1:2 template (1000 × 2000 px).")}</p>
              {warnings.map((w) => (
                <p key={w} className="mt-1 text-xs text-amber-700">{t(w)}</p>
              ))}
            </Field>}

            {/* The 2 fixed picture views: Back, Side */}
            {pending.length === 0 && (
              <div className="flex gap-3 overflow-x-auto pb-2">
                <BackCard
                  model={modelLabel(modelIds[0])}
                  image={file || product ? preview : ""}
                  template={templates[modelIds[0]] || generatedTemplate(modelIds[0])}
                  busy={tplBusy}
                  onGenerate={() => (templates[modelIds[0]] ? showToast("This model already has a template. Use Replace to change the design.") : generateFor([modelIds[0]]))}
                  onReplace={pickFile}
                />
                <ViewCard
                  label="Side"
                  model={modelLabel(modelIds[0])}
                  busy={sideBusy}
                  onGenerate={generateSide}
                  onReplace={replaceSide}
                  zoom={sideSrc ? (close) => <ImageZoom label="Side" src={sideSrc} onClose={close} /> : undefined}
                >
                  {sideSrc ? <img src={sideSrc} alt="Side" className="h-full w-full object-contain" /> : <span className="px-1 text-[11px] text-gray-500">{modelLabel(modelIds[0])}<br />Not generated</span>}
                </ViewCard>
              </div>
            )}

            {/* Real side-view pictures per brand (the drawn Side is only used when none is uploaded) */}
            {pending.length === 0 && (
              <div className="rounded-lg border border-gray-200 p-3">
                <p className="text-sm font-medium text-gray-700">Side templates (real side-view PNG, up to 3 MB)</p>
                <div className="mt-2 flex flex-wrap gap-4 text-xs">
                  {[["apple", "iPhone"], ["samsung", "Samsung"], ["generic", "Generic (other brands)"]].map(([kind, name]) => (
                    <div key={kind} className="flex items-center gap-2">
                      <span className="font-medium">{name}:</span>
                      {sideTemplates[kind] ? <span className="text-green-700">uploaded</span> : <span className="text-gray-500">none</span>}
                      <label className={`cursor-pointer rounded border border-gray-300 px-2 py-0.5 font-medium hover:bg-gray-100 ${tplBusy ? "pointer-events-none opacity-50" : ""}`}>
                        {sideTemplates[kind] ? "Replace" : "Upload"}
                        <input type="file" accept=".png,image/png" className="hidden" onChange={uploadSideTemplate(kind)} />
                      </label>
                      {sideTemplates[kind] && <button type="button" onClick={() => deleteSideTemplate(kind)} className="text-red-600 hover:underline">Remove</button>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={saving || sideBusy || coverBusy}
        className="rounded-lg bg-[#E8731A] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {saving ? "Saving..." : "Save"}
      </button>
    </form>
  );
}

// One tab's list: skeleton while loading, error + Retry, empty message, or the products
function ProductList({ titleOf = sectionTitle, items, loading, error, onRetry, onEdit, onDelete, onToggle, busyId, showSection = false, toggleOnly = false }) {
  if (error) return <ErrorState onRetry={onRetry} />;
  if (loading)
    return (
      <ul className="space-y-3" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <li key={i} className="flex items-center gap-4 rounded-lg bg-white p-3 shadow-sm">
            <div className="skeleton h-20 w-20 shrink-0 rounded-lg" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-2/3 rounded" />
              <div className="skeleton h-4 w-1/3 rounded" />
              <div className="skeleton h-4 w-1/2 rounded" />
            </div>
          </li>
        ))}
      </ul>
    );
  if (!items.length) return <p className="py-8 text-center text-sm text-gray-500">No products added yet</p>;
  return (
    <ul className="space-y-3">
      {items.map((p) => (
        <li key={p._id} className={`flex flex-wrap items-center gap-4 rounded-lg bg-white p-3 shadow-sm ${isHidden(p) ? "opacity-70" : ""}`}>
          <img src={cloudinaryUrl(imageUrl(p), 400)} alt={p.name} width={80} height={80} loading="lazy" decoding="async" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-semibold text-gray-900">
              {p.name}
              {isHidden(p) && <span className="ml-2 rounded bg-gray-200 px-1.5 py-0.5 text-xs font-medium text-gray-600">Hidden</span>}
              {p.status === "inactive" && <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-700">Inactive</span>}
            </p>
            {p.sku && <p className="text-xs text-gray-500">SKU: {p.sku} &middot; Stock: {p.countInStock ?? 0}</p>}
            {showSection && <p className="text-xs text-[#B8860B]">{titleOf(p.section)}</p>}
            <p className="text-gray-600">{p.device}</p>
            <p className="mt-1">
              <span className="font-bold">{formatPrice(p.newRate)}</span>{" "}
              <span className="text-gray-400 line-through">{formatPrice(p.oldRate)}</span>{" "}
              <span className="font-semibold text-green-700">{p.discount}% OFF</span>
            </p>
          </div>
          <div className="flex gap-2">
            {toggleOnly ? (
              // Add Product page: the only action is whether users can see the product
              <button
                onClick={() => onToggle(p)}
                disabled={busyId === p._id}
                aria-label={isHidden(p) ? "Not visible: click to show to users" : "Visible: click to hide from users"}
                className={`rounded-md px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50 ${isHidden(p) ? "bg-gray-500" : "bg-green-600"}`}
              >
                {isHidden(p) ? "Not visible" : "Visible"}
              </button>
            ) : (
              <>
                <button
                  onClick={() => onToggle(p)}
                  disabled={busyId === p._id}
                  className="rounded-md border border-gray-400 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                >
                  {isHidden(p) ? "Show" : "Hide"}
                </button>
                <button onClick={() => onEdit(p)} className="rounded-md border border-[#4A0E1E] px-3 py-1.5 text-sm font-medium text-[#4A0E1E] hover:bg-[#4A0E1E] hover:text-white">
                  Edit
                </button>
                <button onClick={() => onDelete(p)} className="rounded-md border border-red-600 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-600 hover:text-white">
                  Delete
                </button>
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function AdminDashboard() {
  const { admin: user, adminLogout } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();
  const { products, loading, error, reload } = useProducts({ admin: true });
  const { modules, reload: reloadModules } = useModules(); // admin-created modules appear as tabs
  const [tab, setTab] = useState(ADD_KEY); // ADD_KEY, ALL_KEY or a section key
  const [q, setQ] = useState(""); // search in the All Products tab
  const [form, setForm] = useState(null); // null | { product? }
  const [formRound, setFormRound] = useState(0); // bumped after a save: the form starts fresh (not stuck on "Saving...")
  const [sidebar, setSidebar] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  // Fixed tabs, with each admin-created module added after the built-in sections (before Banners)
  const baseTabs = [...TABS.slice(0, 2 + SECTION_LIST.length), ...modules.map((m) => ({ key: m.key, title: m.title })), ...TABS.slice(2 + SECTION_LIST.length)];
  // "Customize" sits in the middle of the menu; the other items keep their order
  const mid = Math.floor(baseTabs.length / 2);
  const tabs = [...baseTabs.slice(0, mid), { key: SECTIONS_KEY, title: "Customize" }, ...baseTabs.slice(mid)];
  const titleOf = (key) => modules.find((m) => m.key === key)?.title || sectionTitle(key);
  const tabTitle = (tabs.find((s) => s.key === tab) || tabs[0]).title;
  const isAdd = tab === ADD_KEY;
  const isAll = tab === ALL_KEY;
  const isBanners = tab === BANNERS_KEY;
  const isReels = tab === REELS_KEY;
  const isDevice = tab === DEVICE_KEY;
  const isSections = tab === SECTIONS_KEY;

  // 401 / 403 are already handled globally (redirect); other errors become a toast
  const fail = (ex) => !ex.handled && showToast(ex.message || "Something went wrong", "error");

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteProduct(toDelete._id);
      showToast("Product deleted");
      reload(true);
    } catch (ex) {
      fail(ex);
    }
    setDeleting(false);
    setToDelete(null);
  };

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

  // Close the sidebar on Escape
  useEffect(() => {
    if (!sidebar) return;
    const onKey = (e) => e.key === "Escape" && setSidebar(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sidebar]);

  // Products shown in the current tab (count shown at the top of the section)
  const needle = q.trim().toLowerCase();
  const tabItems = products.filter((p) =>
    isAll ? `${p.name} ${p.device}`.toLowerCase().includes(needle) : sectionKey(p.section) === tab
  );
  const isProductTab = isAdd || isAll || !(isBanners || isReels || isDevice || isSections);

  // Edit always opens the one form on the Add Product tab
  const startEdit = (product) => {
    setTab(ADD_KEY);
    setForm({ product });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goTab = (key) => {
    setTab(key);
    setForm(null);
  };

  const handleLogout = async () => {
    adminLogout();
    navigate("/admin/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      <header className="bg-[#4A0E1E] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <button aria-label="Open sidebar" onClick={() => setSidebar(true)}>
              <Menu size={24} />
            </button>
            <h1 className="text-lg font-semibold md:text-xl">Admin Dashboard</h1>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span>{user.name}</span>
            <button onClick={handleLogout} className="rounded-md bg-[#E8731A] px-3 py-1.5 font-medium hover:opacity-90">
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Sidebar drawer */}
      {sidebar && (
        <div className="fixed inset-0 z-50 flex" onMouseDown={(e) => e.target === e.currentTarget && setSidebar(false)}>
          <div className="absolute inset-0 bg-black/40" onClick={() => setSidebar(false)} />
          <aside className="relative z-10 flex h-full w-64 flex-col bg-[#4A0E1E] p-4 text-white shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <span className="text-lg font-semibold">Menu</span>
              <button aria-label="Close sidebar" onClick={() => setSidebar(false)}>
                <X size={22} />
              </button>
            </div>
            <nav className="flex flex-col gap-1 text-sm">
              {tabs.map((s) => (
                <button
                  key={s.key}
                  onClick={() => { goTab(s.key); setSidebar(false); }}
                  className={`rounded-md px-3 py-2 text-left hover:bg-white/10 ${tab === s.key ? "bg-white/15 font-semibold" : ""}`}
                >
                  {s.title}
                </button>
              ))}
            </nav>
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-3xl px-4 py-6">
        {/* Tabs */}
        <div role="tablist" className="mb-5 flex flex-wrap gap-2 border-b border-gray-200">
          {tabs.map((s) => (
            <button
              key={s.key}
              role="tab"
              aria-selected={tab === s.key}
              onClick={() => goTab(s.key)}
              className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
                tab === s.key ? "border-[#E8731A] text-[#4A0E1E]" : "border-transparent text-gray-500 hover:text-gray-800"
              }`}
            >
              {s.title}
            </button>
          ))}
        </div>

        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#4A0E1E]">
            {isAdd ? "Add Product" : tabTitle}
            {isProductTab && !isAdd && !loading && !error && (isAll
              ? <span className="ml-1">({products.length})</span>
              : <span className="ml-2 text-sm font-medium text-gray-500">({tabItems.length} {tabItems.length === 1 ? "product" : "products"})</span>)}
          </h2>
        </div>

        {isBanners ? (
          <BannersTab />
        ) : isSections ? (
          <SectionsTab />
        ) : isDevice ? (
          <DeviceCoversTab />
        ) : isReels ? (
          <ReelsTab />
        ) : (
          <>
            {isAdd && (
              <div className="mb-6">
                <ProductForm
                  key={`${form?.product ? form.product._id : "new"}-${formRound}`}
                  product={form?.product}
                  onClose={() => setForm(null)}
                  modules={modules}
                  onDone={(moduleAdded) => {
                    if (moduleAdded) reloadModules(); // new module -> dropdown + tab
                    setForm(null);
                    setFormRound((n) => n + 1);
                    reload(true); // the product is already live for users; the list below refreshes
                  }}
                />
              </div>
            )}
            {isAll && (
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search all products by name or device"
                aria-label="Search products"
                className="mb-4 w-full max-w-sm rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]/40"
              />
            )}
            {/* The Add Product tab shows only the form; products are listed on the other tabs */}
            {!isAdd && (() => {
              const list = (items) => (
                <ProductList
                  titleOf={titleOf}
                  showSection={isAll}
                  items={items}
                  loading={loading}
                  error={error}
                  onRetry={reload}
                  onEdit={startEdit}
                  onDelete={setToDelete}
                  onToggle={toggle}
                  busyId={busyId}
                />
              );
              return isAll && !loading && !error
                ? <GroupedProducts items={tabItems} modules={modules} titleOf={titleOf} filtering={!!needle} renderList={list} />
                : list(tabItems);
            })()}
          </>
        )}
      </main>

      {toDelete && (
        <ConfirmDialog
          message="Are you sure you want to delete this product?"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => !deleting && setToDelete(null)}
        />
      )}
    </div>
  );
}
