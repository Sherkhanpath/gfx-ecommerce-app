import { useNavigate } from "react-router-dom";
import ProductPhoto from "../components/ProductPhoto.jsx";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import WhatsAppButton from "../components/WhatsAppButton.jsx";
import { SkeletonCard } from "../components/Skeleton.jsx";
import { useCart } from "../context/CartContext.jsx";
import { useWishlist } from "../context/WishlistContext.jsx";
import { formatPrice } from "../data/products.js";
import { pid, toCard } from "../data/productCards.js";
import { useProductPopup } from "../context/ProductPopupContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";

// /wishlist: saved products with Add to Cart and Remove (login required, see App.jsx)
export default function Wishlist() {
  const { t } = useLanguage();
  const { items, loading, toggle } = useWishlist();
  const { add } = useCart();
  const navigate = useNavigate();
  const openProduct = useProductPopup();

  return (
    <>
      <Navbar />
      <main className="mx-auto min-h-[50vh] max-w-7xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-bold text-maroon md:text-3xl">{t("My Wishlist")}</h1>

        {loading && !items.length ? (
          <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <SkeletonCard key={i} />)}
          </div>
        ) : !items.length ? (
          <div className="py-12 text-center">
            <p className="text-lg font-semibold text-maroon">{t("No items in your wishlist")}</p>
            <button onClick={() => navigate("/")} className="mt-4 rounded-lg bg-[#E8731A] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
              {t("Continue Shopping")}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
            {items.map((p) => {
              const out = p.stock === 0;
              return (
                <div key={pid(p)} className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-100">
                  <button type="button" onClick={() => openProduct(toCard(p))} aria-label={t("Open {name}", { name: p.name })} className="block w-full">
                    <div className="aspect-[3/4] w-full overflow-hidden bg-gray-50"><ProductPhoto product={p} /></div>
                  </button>
                  <div className="space-y-2 p-3">
                    <h3 onClick={() => openProduct(toCard(p))} className="line-clamp-2 min-h-[2.5rem] cursor-pointer text-sm font-bold leading-5">{p.name}</h3>
                    <div className="flex items-baseline gap-2">
                      <span className="font-bold">{formatPrice(p.newRate)}</span>
                      <span className="text-sm text-gray-400 line-through">{formatPrice(p.oldRate)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        disabled={out}
                        onClick={() => add(pid(p))}
                        className="rounded-lg bg-[#E8731A] py-2 text-xs font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {out ? t("Out of stock") : t("Add to Cart")}
                      </button>
                      <button
                        onClick={() => toggle(pid(p))}
                        className="rounded-lg border border-red-600 py-2 text-xs font-semibold text-red-600 hover:bg-red-600 hover:text-white"
                      >
                        {t("Remove")}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
