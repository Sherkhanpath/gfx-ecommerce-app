import { Fragment, useCallback, useEffect, useState } from "react";
import Navbar from "../components/Navbar.jsx";
import HeroBanner from "../components/HeroBanner.jsx";
import ProductCarousel from "../components/ProductCarousel.jsx";
import ProductGrid from "../components/ProductGrid.jsx";
import CustomiseBanner from "../components/CustomiseBanner.jsx";
import DealCard from "../components/DealCard.jsx";
import ProductCard from "../components/ProductCard.jsx";
import BannerSlider from "../components/BannerSlider.jsx";
import InstagramReels from "../components/InstagramReels.jsx";
import Footer from "../components/Footer.jsx";
import WhatsAppButton from "../components/WhatsAppButton.jsx";
import { bannerSlides } from "../data/products.js";
import { isHidden, sectionKey, toCard } from "../data/productCards.js";
import useProducts from "../hooks/useProducts.js";
import useModuleConfig from "../hooks/useModuleConfig.js";
import useModules from "../hooks/useModules.js";
import { getBanners } from "../services/bannerService.js";
import { getProductsPage } from "../services/productService.js";
import { useLanguage } from "../context/LanguageContext.jsx";

// Picks the right card type for a product (deal products have designs)
const AnyCard = ({ product }) => (product.designs ? <DealCard product={product} /> : <ProductCard product={product} />);

const MORE = 10; // "View all" adds this many, then the button goes away

// "All Products": the first `first` (the module's product limit), then one "View all" click loads 10 more
function AllProducts({ first: FIRST, title }) {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [more, setMore] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getProductsPage({ limit: FIRST, skip: 0 });
      setItems(res.products);
      setTotal(res.total);
    } catch (e) {
      setError(e);
    }
    setLoading(false);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const viewAll = async () => {
    setMore(true);
    try {
      const res = await getProductsPage({ limit: MORE, skip: FIRST });
      setItems((list) => [...list.slice(0, FIRST), ...res.products]);
      setExpanded(true);
    } catch (e) {
      setError(e);
    }
    setMore(false);
  };

  const cards = items.filter((p) => !isHidden(p)).slice(0, FIRST + MORE).map(toCard);
  return (
    <>
      <ProductGrid title={title} products={cards} CardComponent={AnyCard} count={total} loading={loading} error={error} onRetry={load} />
      {!loading && !error && !expanded && total > FIRST && (
        <div className="-mt-4 pb-8 text-center">
          <button
            disabled={more}
            onClick={viewAll}
            className="rounded-lg border-2 border-[#4A0E1E] px-6 py-2.5 text-sm font-semibold text-[#4A0E1E] transition hover:bg-[#4A0E1E] hover:text-white disabled:opacity-50"
          >
            {more ? t("Loading...") : t("View all")}
          </button>
        </div>
      )}
    </>
  );
}

// Home page: sections in order, top to bottom
export default function Home() {
  // One fetch through the service; each section filters its own products
  const { products, loading, error, reload } = useProducts();
  const forSection = (name) => products.filter((p) => sectionKey(p.section) === name && p.showInModule !== false && !isHidden(p)).map(toCard);
  const state = { loading, error, onRetry: reload };
  const { modules: customModules, loaded: customLoaded } = useModules(); // modules the admin created
  const { lang, t } = useLanguage();
  const config = useModuleConfig(customModules, customLoaded); // modules in the admin's order (null until loaded)
  // Title in the chosen language; an empty Hindi title falls back to the English one
  const titleOf = (m) => (lang === "hi" && m.titleHi ? m.titleHi : m.titleEn);

  // Admin banners: if the API fails or returns nothing, the default banners are shown
  const [banners, setBanners] = useState({ hero: null, slides: [], customise: null, loading: true });
  useEffect(() => {
    getBanners()
      .then((b) => setBanners({ hero: b?.hero || null, slides: b?.slides || [], customise: b?.customise || null, loading: false }))
      .catch(() => setBanners({ hero: null, slides: [], customise: null, loading: false }));
  }, []);
  return (
    <>
      <Navbar />
      <HeroBanner image={banners.hero?.image?.url} loading={banners.loading} />
      {/* The modules follow the banner, in the order saved by the admin; hidden ones are skipped */}
      {config &&
        config.map((m) => {
          const title = titleOf(m);
          let body = null;
          if (!m.visible) body = null;
          else if (m.key === "top") body = <ProductCarousel title={title} products={forSection("top")} limit={m.limit} {...state} />;
          else if (m.key === "all") body = <AllProducts first={m.limit} title={title} />;
          else if (m.key === "nameVibe") body = <ProductGrid title={title} products={forSection("nameVibe")} limit={m.limit} viewAllTo="/section/nameVibe" {...state} />;
          else if (m.key === "deal") body = <ProductGrid title={title} products={forSection("deal")} CardComponent={DealCard} limit={m.limit} viewAllTo="/section/deal" {...state} />;
          else if (m.key === "reels") body = <InstagramReels />;
          else if (customModules.some((c) => c.key === m.key)) body = <ProductGrid title={title} products={forSection(m.key)} limit={m.limit} viewAllTo={`/section/${m.key}`} {...state} />;
          return (
            <Fragment key={m.key}>
              {m.key === "reels" && <BannerSlider slides={banners.slides.length ? banners.slides : bannerSlides} loading={banners.loading} />}
              {body}
              {m.key === "nameVibe" && <CustomiseBanner image={banners.customise?.image?.url} loading={banners.loading} />}
            </Fragment>
          );
        })}
      <Footer />
      <WhatsAppButton />
    </>
  );
}
