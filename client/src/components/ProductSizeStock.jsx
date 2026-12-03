import { useLanguage } from "../context/LanguageContext.jsx";

export default function ProductSizeStock({ variants, className = "" }) {
  const { t } = useLanguage();
  return (
    <ul aria-label={t("Stock by size")} className={`space-y-0.5 text-gray-600 ${className}`}>
      {variants.map(({ size, stock }) => (
        <li key={size}>
          <span className="font-medium">{size}</span> &mdash; {stock > 0
            ? t("{stock} left", { stock })
            : <span className="text-red-600">{t("Out of stock")}</span>}
        </li>
      ))}
    </ul>
  );
}
