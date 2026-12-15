import { useId, useState } from "react";
import { SECTION_LIST, calcDiscount, sectionKey } from "../data/productCards.js";

export const inputCls = (error) =>
  `w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]/40 ${error ? "border-red-500" : "border-gray-300"}`;

export function Field({ label, id, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

const NEW_VALUE = "__new";

export function useProductModule(initialSection, modules, initialShowInModule) {
  const tracksVisibility = initialShowInModule !== undefined;
  const [section, setSection] = useState(() => sectionKey(initialSection) || "");
  const [showNew, setShowNew] = useState(false);
  const [showInModule, setShowInModule] = useState(initialShowInModule ?? false);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const options = [...SECTION_LIST, ...modules];
  const newTitle = newName.trim().replace(/\s+/g, " ");
  const existing = options.find((s) => s.title.toLowerCase() === newTitle.toLowerCase());
  const createsModule = showNew && !!newTitle && !existing;
  const value = showNew && newTitle ? (existing?.key || NEW_VALUE) : section;

  return {
    showNew, showInModule: tracksVisibility ? showInModule : showNew, newName, newTitle, options, value, createsModule, error,
    select(key) {
      setSection(key);
      setShowNew(false);
      if (tracksVisibility) setShowInModule(Boolean(key));
      setNewName("");
      setError("");
    },
    startNew() {
      setShowNew(true);
      if (tracksVisibility) setShowInModule(true);
      setError("");
    },
    toggle(next) {
      if (tracksVisibility) setShowInModule(next);
      if (!tracksVisibility || !next) setShowNew(next);
      if (!next) setNewName("");
      setError("");
    },
    rename(name) {
      setNewName(name);
      setError("");
    },
    validate() {
      const message = showNew ? (!newTitle && "Enter the module name") : (!section && "Select a module");
      setError(message || "");
      return !message;
    },
    append(fd) {
      fd.append("section", value);
      if (createsModule) fd.append("newModule", newTitle);
    },
  };
}

export function ModuleFields({ module, label = "Module" }) {
  const id = useId();
  const { showNew, showInModule, newName, newTitle, options, value, createsModule, error, select, startNew, toggle, rename } = module;
  const sectionError = !showNew && error;
  const nameError = showNew && error;

  return (
    <>
      <Field label={label} id={`${id}-section`} error={sectionError}>
        <select id={`${id}-section`} className={inputCls(sectionError)} value={value} onChange={(e) => select(e.target.value)}>
          <option value="">Select a module</option>
          {options.map((s) => <option key={s.key} value={s.key}>{s.title}</option>)}
          {createsModule && <option value={NEW_VALUE}>{newTitle}</option>}
        </select>
        <button type="button" onClick={startNew} className="mt-2 rounded-lg border border-[#4A0E1E] px-3 py-1.5 text-xs font-semibold text-[#4A0E1E] hover:bg-[#4A0E1E] hover:text-white">
          + Create New Section
        </button>
      </Field>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-gray-700">Show in Module</legend>
        <div className="flex gap-5 py-2 text-sm">
          {[["No", false], ["Yes", true]].map(([label, val]) => (
            <label key={label} className="flex items-center gap-1.5">
              <input type="radio" name="showInModule" checked={showInModule === val} onChange={() => toggle(val)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {showNew && (
        <Field label="Module heading / name" id={`${id}-name`} error={nameError}>
          <input id={`${id}-name`} className={inputCls(nameError)} value={newName} maxLength={60} placeholder="e.g. New Arrivals" autoFocus onChange={(e) => rename(e.target.value)} />
          <p className="mt-1 text-xs text-gray-500">This name is added to the Module dropdown, saved with the product, and shown as a new module on the user side.</p>
        </Field>
      )}
    </>
  );
}

export function PricingFields({ values, errors, rateError, onChange, labels }) {
  const id = useId();
  const discount = calcDiscount(values.oldRate, values.newRate);
  return (
    <>
      <Field label={labels?.oldRate ?? "Old rate"} id={`${id}-old`} error={errors.oldRate}>
        <input id={`${id}-old`} type="number" min="0" className={inputCls(errors.oldRate)} value={values.oldRate} onChange={onChange("oldRate")} />
      </Field>
      <Field label={labels?.newRate ?? "New rate"} id={`${id}-new`} error={errors.newRate || rateError}>
        <input id={`${id}-new`} type="number" min="0" className={inputCls(errors.newRate || rateError)} value={values.newRate} onChange={onChange("newRate")} />
      </Field>
      <Field label={labels?.discount ?? "Discount (%)"} id={`${id}-discount`}>
        <input id={`${id}-discount`} readOnly tabIndex={-1} value={discount} placeholder="Auto" className="w-full cursor-not-allowed rounded-lg border border-gray-300 bg-gray-100 px-3 py-2.5 text-sm text-gray-700 outline-none" />
      </Field>
    </>
  );
}

export function CoverProductFields({ product, values, errors, rateError, onChange, module }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {product?.sku && (
        <Field label="SKU">
          <input readOnly tabIndex={-1} value={product.sku} className="w-full cursor-not-allowed rounded-lg border border-gray-300 bg-gray-100 px-3 py-2.5 text-sm text-gray-700 outline-none" />
        </Field>
      )}
      <Field label="Description" error={errors.description}>
        <textarea rows={3} className={inputCls(errors.description)} value={values.description} onChange={onChange("description")} />
      </Field>
      <ModuleFields module={module} />
      <PricingFields values={values} errors={errors} rateError={rateError} onChange={onChange} />
      <Field label="Stock" error={errors.stock}>
        <input type="number" min="0" step="1" className={inputCls(errors.stock)} value={values.stock} onChange={onChange("stock")} />
      </Field>
      <Field label="Status">
        <select className={inputCls(false)} value={values.status} onChange={onChange("status")}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </Field>
    </div>
  );
}
