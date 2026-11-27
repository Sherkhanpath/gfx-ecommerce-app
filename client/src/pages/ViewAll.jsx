import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import WhatsAppButton from "../components/WhatsAppButton.jsx";
import ProductGrid from "../components/ProductGrid.jsx";
import DealCard from "../components/DealCard.jsx";
import ProductCard from "../components/ProductCard.jsx";
import NotFound from "./NotFound.jsx";
import useProducts from "../hooks/useProducts.js";
import useSections from "../hooks/useSections.js";
import useModules from "../hooks/useModules.js";
import { isHidden, sectionKey, sectionTitle, toCard } from "../data/productCards.js";
import { useLanguage } from "../context/LanguageContext.jsx";

const BATCH = 20; // cards shown first; each press of the button adds this many

// URL name -> section title and card type
const SECTION_BY_NAME = {
  top: { title: sectionTitle("top"), Card: ProductCard },
  nameVibe: { title: sectionTitle("nameVibe"), Card: ProductCard },
  deal: { title: sectionTitle("deal"), Card: DealCard },
  coupleCase: { title: sectionTitle("coupleCase"), Card: ProductCard },
  nameCase: { title: sectionTitle("nameCase"), Card: ProductCard },
};

// /section/:name (or a fixed module page such as /couple-case via the `module` prop): every visible product of one section
export default function ViewAll({ module }) {
  const { t } = useLanguage();
  const params = useParams();
  const name = module || params.name;
  const { modules, loaded } = useModules();
  const custom = modules.find((m) => m.key === name);
  const section = Object.hasOwn(SECTION_BY_NAME, name) ? SECTION_BY_NAME[name] : custom ? { title: custom.title, Card: ProductCard } : null;
  const isKnown = !!section || (!loaded && /^m_/.test(name || ""));
  const { products, loading, error, reload } = useProducts({ section: isKnown ? name : undefined });
  const sections = useSections();
  const [visible, setVisible] = useState(BATCH);
  useEffect(() => setVisible(BATCH), [name]);

  if (!section && !loaded && isKnown) return null; // custom module list still loading
  if (!section || sections?.[name] === false) return <NotFound />; // invalid name, or switched off by the admin

  const items = products.filter((p) => sectionKey(p.section) === name && !isHidden(p)).map(toCard);

  return (
    <>
      <Navbar />
      <ProductGrid
        title={section.title}
        products={items.slice(0, visible)}
        CardComponent={section.Card}
        count={items.length}
        loading={loading}
        error={error}
        onRetry={reload}
      />
      {!loading && !error && items.length > visible && (
        <div className="pb-8 text-center">
          <button
            onClick={() => setVisible((v) => v + BATCH)}
            className="rounded-lg border-2 border-[#4A0E1E] px-6 py-2.5 text-sm font-semibold text-[#4A0E1E] transition hover:bg-[#4A0E1E] hover:text-white"
          >
            {t("View all")}
          </button>
        </div>
      )}
      <Footer />
      <WhatsAppButton />
    </>
  );
}
