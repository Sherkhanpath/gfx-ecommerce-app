import { useMemo } from "react";
import { Search } from "lucide-react";
import SearchSelect from "./SearchSelect.jsx";
import { BRAND_MODELS, findBrand, findModel } from "../data/devices.js";
import { useLanguage } from "../context/LanguageContext.jsx";

const btn = "rounded-lg px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40";
const BRAND_OPTIONS = BRAND_MODELS.map((b) => ({ value: b.id, label: b.name }));

// Device dropdown + Model dropdown (disabled until a device is chosen). Both are searchable by typing.
// modelNote(id) can return small text shown after a model (e.g. "(No covers yet)"). Also used by the admin tab.
// isAvailable(modelId) (optional, user side): when given, devices / models without it are left out of the dropdowns.
export function ModelPicker({ brandId, modelId, onBrand, onModel, modelNote, isAvailable, deviceLabel, modelLabel }) {
  const { t } = useLanguage();
  const brand = findBrand(brandId);
  const brandOptions = useMemo(
    () => (isAvailable ? BRAND_MODELS.filter((b) => b.models.some((m) => isAvailable(m.id))).map((b) => ({ value: b.id, label: b.name })) : BRAND_OPTIONS),
    [isAvailable]
  );
  const options = useMemo(
    () =>
      (brand?.models || [])
        .filter((m) => !isAvailable || isAvailable(m.id))
        .map((m) => ({ value: m.id, label: m.name, note: modelNote?.(m.id) })),
    [brand, modelNote, isAvailable]
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <SearchSelect ariaLabel={t("Device")} value={brandId} onChange={onBrand} options={brandOptions} placeholder={deviceLabel ?? t("Select device")} />
      <SearchSelect ariaLabel={t("Model")} value={modelId} onChange={onModel} options={options} placeholder={modelLabel ?? t("Select model")} disabled={!brand} />
    </div>
  );
}

// Picker + Search / Clear. State lives in the page (URL).
export default function DeviceSelector({ brandId, modelId, loading, modelNote, isAvailable, onBrand, onModel, onSearch, onClear }) {
  const { t } = useLanguage();
  const model = findModel(brandId, modelId);
  return (
    <div>
      <ModelPicker brandId={brandId} modelId={modelId} onBrand={onBrand} onModel={onModel} modelNote={modelNote} isAvailable={isAvailable} />
      <div className="mt-3 flex gap-3">
        <button disabled={!model || loading} onClick={onSearch} className={`${btn} flex items-center gap-2 bg-[#E8731A] text-white hover:opacity-90`}>
          <Search size={16} /> {t("Search")}
        </button>
        {(brandId || modelId) && (
          <button onClick={onClear} className={`${btn} border border-gray-300 hover:bg-gray-100`}>{t("Clear")}</button>
        )}
      </div>
    </div>
  );
}
