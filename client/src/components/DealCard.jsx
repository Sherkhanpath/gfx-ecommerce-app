import SmartImage from "./SmartImage.jsx";
import WishlistButton from "./WishlistButton.jsx";
import useOpenProduct from "../hooks/useOpenProduct.js";
import { formatPrice } from "../data/products.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { TSHIRT_CATEGORY } from "../data/productCategories.js";
import ProductCard from "./ProductCard.jsx";

export default function DealCard({ product }) {
  return product.category === TSHIRT_CATEGORY ? <ProductCard product={product} /> : <CoverDealCard product={product} />;
}

// Bundle card (3 cases side by side).
function CoverDealCard({ product }) {
  const openProduct = useOpenProduct();
  const { t } = useLanguage();
  const open = () => openProduct(product);
  return (
    <>
    <div
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => e.target === e.currentTarget && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open())}
      className="flex h-full cursor-pointer flex-col group overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-100 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative">
        {product.discount > 0 && (
          <span className="absolute right-2 top-2 z-10 rounded bg-badge px-2 py-1 text-xs font-bold text-white">
            {product.discount}% {t("OFF")}
          </span>
        )}
        {product.badge && (
          <span className="absolute left-2 top-2 z-10 rounded bg-gray-900 px-2 py-1 text-xs font-bold text-white">
            {product.badge}
          </span>
        )}
        <WishlistButton productId={product.id} className="absolute bottom-2 right-2 z-10" />
        {/* Whole picture, never cropped: same 3:4 box for every card */}
        <SmartImage
          src={product.image}
          fallbacks={product.fallbacks}
          alt={product.title}
          variant={product.primaryMainUrl ? "product" : product.designs ? "bundle" : "case"}
          designs={product.designs}
          design={product.design}
          hue={product.hue}
          className="aspect-[3/4] bg-gray-50"
        />
      </div>
      <div className="p-3">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-5">{product.title}</h3>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-bold">{formatPrice(product.price)}</span>
          <span className="text-sm text-gray-400 line-through">{formatPrice(product.oldPrice)}</span>
        </div>
      </div>
    </div>
    </>
  );
}
