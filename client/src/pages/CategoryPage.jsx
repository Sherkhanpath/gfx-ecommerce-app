import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import WhatsAppButton from "../components/WhatsAppButton.jsx";
import ProductCard from "../components/ProductCard.jsx";
import DealCard from "../components/DealCard.jsx";
import { ErrorState } from "../components/SectionState.jsx";
import { Reveal, SkeletonCard } from "../components/Skeleton.jsx";
import NotFound from "./NotFound.jsx";
import { getCategoryProducts } from "../services/sectionService.js";
import { toCard } from "../data/productCards.js";
import { useLanguage } from "../context/LanguageContext.jsx";

// /category/:key: the Active products of one section, same cards (and popup) as the Home page
export default function CategoryPage() {
  const { key } = useParams();
  const { lang, t } = useLanguage();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(() => {
    setError(null);
    setData(null);
    getCategoryProducts(key).then(setData).catch(setError);
  }, [key]);
  useEffect(load, [load]);

  if (error?.status === 404) return <NotFound />;
  const Card = key === "deal" ? DealCard : ProductCard;
  const title = data && (lang === "hi" && data.titleHi ? data.titleHi : data.titleEn);
  const items = data ? data.products.map(toCard) : [];
  return (
    <>
      <Navbar />
      <Reveal className="mx-auto max-w-7xl px-4 py-8">
        {data && <h1 className="mb-6 text-2xl font-bold text-maroon md:text-3xl">{title}, {items.length} {t("products")}</h1>}
        {error ? (
          <ErrorState onRetry={load} />
        ) : !data ? (
          <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => <SkeletonCard key={i} wide={Card !== ProductCard} />)}
          </div>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">{t("No products yet")}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
            {items.map((p) => <Card key={p.id} product={p} />)}
          </div>
        )}
      </Reveal>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
