import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext.jsx";
import { useToast } from "../components/Toast.jsx";
import { getWishlist, toggleWishlist } from "../services/wishlistService.js";
import { getProducts } from "../services/productService.js";
import { pid } from "../data/productCards.js";

const WishlistContext = createContext(null);

// Wishlist of the logged-in user. Provides: ids, products (still existing), count, has, toggle, add.
export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const showToast = useToast();
  const email = user?.email;
  const [ids, setIds] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!email) {
      setIds([]);
      return;
    }
    setLoading(true);
    try {
      const [w, p] = await Promise.all([getWishlist(), getProducts()]);
      setIds(w);
      setProducts(p);
    } catch {
      showToast("Could not load your wishlist", "error");
    } finally {
      setLoading(false);
    }
  }, [email, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  // Saved products that still exist (deleted ones are skipped)
  const items = useMemo(() => products.filter((p) => ids.includes(pid(p))), [products, ids]);

  // Adds or removes, with a toast. Returns true when the product is now in the wishlist.
  const toggle = async (productId) => {
    try {
      const res = await toggleWishlist(productId);
      setIds(res.ids);
      showToast(res.added ? "Added to wishlist" : "Removed from wishlist");
      return res.added;
    } catch (e) {
      showToast(e.message || "Something went wrong", "error");
      return false;
    }
  };

  // Adds only if missing (used after login, so it never removes by accident)
  const add = async (productId) => {
    const current = await getWishlist();
    if (current.includes(productId)) {
      setIds(current);
      showToast("Already in your wishlist");
      return;
    }
    await toggle(productId);
    load();
  };

  const value = { items, count: items.length, loading, has: (id) => ids.includes(id), toggle, add, reload: load };
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export const useWishlist = () => useContext(WishlistContext);
