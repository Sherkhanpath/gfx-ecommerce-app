import { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Search, X } from "lucide-react";
import { useDevice } from "../context/DeviceContext.jsx";
import { BRANDS, PHONES } from "../data/phones.js";
import useDialog from "../hooks/useDialog.js";
import { useLanguage } from "../context/LanguageContext.jsx";

// Inner dialog (mounted only while open so its state resets each time)
function Dialog() {
  const { device, setDevice, closeSelector } = useDevice();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const ref = useDialog(closeSelector);
  // Start on the current phone's models when one is already selected
  const [brand, setBrand] = useState(device?.brand || null);
  const [model, setModel] = useState(device?.model || null);
  const [query, setQuery] = useState("");

  const models = brand ? PHONES[brand].filter((m) => m.toLowerCase().includes(query.trim().toLowerCase())) : [];

  const pickBrand = (b) => {
    setBrand(b);
    setModel(null);
    setQuery("");
  };
  const back = () => {
    setBrand(null);
    setModel(null);
    setQuery("");
  };
  const search = () => {
    setDevice({ brand, model });
    closeSelector();
    navigate("/covers");
  };

  return createPortal(
    <div
      className="animate-fade-in fixed inset-0 z-[60] flex items-stretch justify-center bg-black/60 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && closeSelector()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={t("Shop by phone")}
        tabIndex={-1}
        className="animate-scale-in flex h-full w-full flex-col bg-white outline-none sm:h-[34rem] sm:max-w-2xl sm:rounded-2xl sm:shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center gap-2 border-b border-gray-200 px-4 py-3">
          {brand && (
            <button onClick={back} aria-label={t("Back to brands")} className="flex items-center gap-1 text-sm font-medium text-[#4A0E1E] dark:text-[#e8c45a]">
              <ArrowLeft size={18} /> {t("Back")}
            </button>
          )}
          <h2 className="flex-1 text-center text-lg font-bold text-maroon">
            {brand ? t("Select your {brand} model", { brand }) : t("Select your phone brand")}
          </h2>
          <button onClick={closeSelector} aria-label={t("Close")} className="rounded-full p-1 hover:bg-gray-100">
            <X size={22} />
          </button>
        </div>

        {/* Step 1: brands / Step 2: models */}
        <div className="flex-1 overflow-y-auto p-4">
          {!brand ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {BRANDS.map((b) => (
                <button
                  key={b}
                  onClick={() => pickBrand(b)}
                  className="rounded-xl border border-gray-300 px-3 py-4 text-sm font-semibold transition hover:border-[#E8731A] hover:bg-gray-50 hover:text-[#E8731A]"
                >
                  {b}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="relative mb-3">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("Search {brand} models", { brand })}
                  className="w-full rounded-lg border border-gray-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]/40"
                />
              </div>
              {models.length === 0 && <p className="py-8 text-center text-sm text-gray-500">{t("No models found")}</p>}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {models.map((m) => (
                  <button
                    key={m}
                    onClick={() => setModel(m)}
                    aria-pressed={model === m}
                    className={`rounded-lg border px-3 py-2.5 text-left text-sm transition ${
                      model === m
                        ? "border-[#E8731A] bg-[#E8731A]/10 font-semibold text-[#E8731A]"
                        : "border-gray-300 hover:border-[#E8731A]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Step 3 */}
        <div className="border-t border-gray-200 p-4">
          <button
            disabled={!model}
            onClick={search}
            className="w-full rounded-lg bg-[#E8731A] py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("Search Covers")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function PhoneSelectorModal() {
  const { selectorOpen } = useDevice();
  return selectorOpen ? <Dialog /> : null;
}
