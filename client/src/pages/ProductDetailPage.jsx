import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import CoverLayers from "../components/CoverLayers.jsx";
import Footer from "../components/Footer.jsx";
import Navbar from "../components/Navbar.jsx";
import ProductDetail from "../components/ProductDetail.jsx";
import ProductGrid from "../components/ProductGrid.jsx";
import { ErrorState } from "../components/SectionState.jsx";
import { PAYMENT_METHODS } from "../config.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { pid, sectionKey, toCard } from "../data/productCards.js";
import { TSHIRT_CATEGORY } from "../data/productCategories.js";
import { getProductById } from "../services/productService.js";
import { getCategoryProducts } from "../services/sectionService.js";

export default function ProductDetailPage() {
  const { id } = useParams();
  return <ProductById key={id} id={id} />;
}

function RelatedProducts({ product }) {
  const { t } = useLanguage();
  const category = sectionKey(product.section);
  const [attempt, setAttempt] = useState(0);
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!category) return;
    let current = true;
    getCategoryProducts(category, { localErrors: true }).then(
      ({ products }) => {
        if (current) setItems(products);
      },
      (err) => {
        if (current) setError(err);
      },
    );
    return () => {
      current = false;
    };
  }, [category, attempt]);

  const related = (items || []).filter((item) =>
    pid(item) !== pid(product) && item.category !== TSHIRT_CATEGORY && sectionKey(item.section) === category
  );
  if (!category || (items && !related.length)) {
    return (
      <section className="px-4 py-8">
        <h2 className="text-2xl font-bold text-maroon md:text-3xl">{t("Related Products")}</h2>
        <p className="mt-3 text-sm text-gray-600">{t("No other products in this category yet.")}</p>
      </section>
    );
  }
  return (
    <ProductGrid
      title="Related Products"
      products={related.map(toCard)}
      loading={!items}
      error={error}
      onRetry={() => {
        setError(null);
        setAttempt((value) => value + 1);
      }}
    />
  );
}

function ProductById({ id }) {
  const { t } = useLanguage();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ status: "loading" });

  useEffect(() => {
    let current = true;
    getProductById(id).then(
      (product) => {
        if (current) {
          setResult(product && product.category !== TSHIRT_CATEGORY ? { status: "ready", product } : { status: "missing" });
        }
      },
      (error) => {
        if (current) setResult({ status: error.status === 404 ? "missing" : "error" });
      },
    );
    return () => {
      current = false;
    };
  }, [id, attempt]);

  const retry = () => {
    setResult({ status: "loading" });
    setAttempt((value) => value + 1);
  };
  const { status } = result;
  return (
    <>
      <Navbar />
      <main className={`mx-auto max-w-7xl px-4 pt-4 sm:px-8 sm:pt-5 ${status === "ready" ? "" : "min-h-[60vh]"}`}>
        {status === "ready" && (
          <>
            <ProductDetail product={result.product} paymentMethods={PAYMENT_METHODS} />
            <CoverLayers />
            <RelatedProducts product={result.product} />
          </>
        )}
        {status === "loading" && (
          <div role="status" className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] lg:gap-6">
            <div aria-hidden="true" className="skeleton h-[clamp(16rem,55svh,30rem)] rounded-2xl lg:h-[535px]" />
            <p className="text-sm text-gray-600">{t("Loading product…")}</p>
          </div>
        )}
        {status === "error" && <ErrorState onRetry={retry} />}
        {status === "missing" && (
          <div className="py-16 text-center">
            <h1 className="text-2xl font-bold text-maroon">{t("Product not found")}</h1>
            <Link to="/" className="mt-5 inline-block rounded-lg bg-maroon px-5 py-2.5 text-sm font-semibold text-white">
              {t("Go to Home")}
            </Link>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
