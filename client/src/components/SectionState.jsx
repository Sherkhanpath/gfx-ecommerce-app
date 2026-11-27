import { useLanguage } from "../context/LanguageContext.jsx";
// Shared "Something went wrong + Retry" and "No products added yet" blocks for lists
export function ErrorState({ onRetry }) {
  const { t } = useLanguage();
  return (
    <div className="py-8 text-center">
      <p className="text-sm text-gray-600">{t("Something went wrong")}</p>
      <button onClick={onRetry} className="mt-3 rounded-lg bg-[#E8731A] px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
        {t("Retry")}
      </button>
    </div>
  );
}

export function EmptyState() {
  const { t } = useLanguage();
  return <p className="py-8 text-center text-sm text-gray-500">{t("No products added yet")}</p>;
}
