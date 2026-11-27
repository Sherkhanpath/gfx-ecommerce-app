import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { useWishlist } from "../context/WishlistContext.jsx";
import { useProductPopup } from "../context/ProductPopupContext.jsx";
import { useToast } from "./Toast.jsx";
import { getProducts } from "../services/productService.js";
import { pid, toCard } from "../data/productCards.js";
import { clearPending, getPending } from "../utils/pendingAction.js";

// After login, once the user is back on the saved returnPath, runs the saved action once and clears it
export default function PendingActionRunner() {
  const { user, ready } = useAuth();
  const { pathname, search } = useLocation();
  const cart = useCart();
  const wishlist = useWishlist();
  const openProduct = useProductPopup();
  const showToast = useToast();

  useEffect(() => {
    if (!ready || !user) return;
    const action = getPending();
    if (!action || action.returnPath !== pathname + search) return;
    clearPending(); // run only once

    (async () => {
      if (action.type === "add-to-cart") return cart.add(action.productId);
      if (action.type === "wishlist") return wishlist.add(action.productId);
      if (action.type === "open-product") {
        try {
          const found = (await getProducts()).find((p) => pid(p) === action.productId);
          if (found) openProduct(toCard(found));
          else showToast("This product is not available", "error");
        } catch {
          showToast("Something went wrong", "error");
        }
      }
    })();
    // run when the user / location changes; the actions are stable enough for a one-shot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user, pathname, search]);

  return null;
}
