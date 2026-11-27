import { Heart } from "lucide-react";
import { useWishlist } from "../context/WishlistContext.jsx";
import useRequireLogin from "../hooks/useRequireLogin.js";
import { useLanguage } from "../context/LanguageContext.jsx";

// Heart on a product card / popup. Guests are sent to login and the wishlist action runs afterwards.
export default function WishlistButton({ productId, className = "" }) {
  const { has, toggle } = useWishlist();
  const requireLogin = useRequireLogin();
  const saved = has(productId);
  const { t } = useLanguage();

  const onClick = (e) => {
    e.stopPropagation(); // do not open the product popup
    if (!requireLogin({ type: "wishlist", productId })) return;
    toggle(productId);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={saved ? t("Remove from wishlist") : t("Add to wishlist")}
      aria-pressed={saved}
      className={`rounded-full bg-white/90 p-1.5 shadow ring-1 ring-gray-200 transition hover:scale-110 ${className}`}
    >
      <Heart size={18} className={saved ? "fill-red-500 text-red-500" : "text-gray-600"} />
    </button>
  );
}
