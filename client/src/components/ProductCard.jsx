import SmartImage from "./SmartImage.jsx";
import { CoverPhoto, useOutlineMask } from "./CoverArt.jsx";
import useModelTemplate from "../hooks/useModelTemplate.js";
import WishlistButton from "./WishlistButton.jsx";
import useOpenProduct from "../hooks/useOpenProduct.js";
import { formatPrice } from "../data/products.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { TSHIRT_CATEGORY } from "../data/productCategories.js";

// Card activation uses the detail route for the pilot product and the popup for the rest.
export default function ProductCard({ product }) {
  const openProduct = useOpenProduct();
  const { t } = useLanguage();
  const isTShirt = product.category === TSHIRT_CATEGORY;
  const template = useModelTemplate(product, isTShirt);
  const mask = useOutlineMask(template);
  const open = () => openProduct(template ? { ...product, template } : product);
  return (
    <>
    <div
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => e.target === e.currentTarget && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open())}
      className="flex h-full cursor-pointer flex-col group overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-100 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
      {/* Same picture box for every card (3:4), whatever the phone template's own proportions */}
      <div className="relative aspect-[3/4] w-full shrink-0 overflow-hidden bg-gray-50">
        {/* discount badge */}
        <span className="absolute right-2 top-2 z-10 rounded bg-badge px-2 py-1 text-xs font-bold text-white">
          {product.discount}% {t("OFF")}
        </span>
        {product.stock === 0 && (
          <span className="absolute bottom-2 left-2 z-10 rounded bg-red-600 px-2 py-1 text-xs font-bold text-white">{t("Out of stock")}</span>
        )}
        <WishlistButton productId={product.id} className="absolute bottom-2 right-2 z-10" />
        {/* Same picture as the popup: artwork inside the model's phone template.
            The phone (camera + frame) always stays visible, also on hover. Images ignore the pointer
            so every click lands on the card and opens the popup. */}
        {template ? (
          <div className="pointer-events-none absolute inset-0 flex select-none items-center">
            <div className="w-full">
              <CoverPhoto image={product.image} template={template} mask={mask} frame={3 / 4} width={400} />
            </div>
          </div>
        ) : (
          <SmartImage
            src={product.image}
            fallbacks={product.fallbacks}
            alt={product.title}
            variant={isTShirt ? "product" : "case"}
            design={product.design}
            hue={product.hue}
            name={product.printedName}
            device={product.device}
            className="h-full w-full bg-gray-50"
          />
        )}
      </div>

      {!isTShirt && <div className="bg-gray-100 py-1.5 text-center text-xs text-gray-600">{t("Select your Phone Model Inside")}</div>}

      <div className="flex-1 p-3">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-5">{product.title}</h3>
        {!isTShirt && (
          <p className="mt-0.5 h-4 truncate text-xs text-gray-500">{product.deviceLabel || " "}</p>
        )}
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-bold">{formatPrice(product.price)}</span>
          <span className="text-sm text-gray-400 line-through">{formatPrice(product.oldPrice)}</span>
        </div>
      </div>
    </div>
    </>
  );
}
