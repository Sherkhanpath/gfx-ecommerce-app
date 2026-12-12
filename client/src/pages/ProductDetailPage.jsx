import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Footer from "../components/Footer.jsx";
import Navbar from "../components/Navbar.jsx";
import ProductDetail from "../components/ProductDetail.jsx";
import { ErrorState } from "../components/SectionState.jsx";
import { PAYMENT_METHODS, productDetailPath } from "../config.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { getProductById } from "../services/productService.js";

export default function ProductDetailPage() {
  const { id } = useParams();
  return <ProductById key={id} id={id} />;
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
          const path = product && productDetailPath(id, Boolean(product.primaryMainUrl));
          setResult(path ? { status: "ready", product } : { status: "missing" });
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
        {status === "ready" && <ProductDetail product={result.product} paymentMethods={PAYMENT_METHODS} />}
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
