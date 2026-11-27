import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext.jsx";
import { useToast } from "../components/Toast.jsx";
import * as cart from "../services/cartService.js";
import { getProducts } from "../services/productService.js";
import { maxQtyFor, pid } from "../data/productCards.js";

const CartContext = createContext(null);

const DIWALI_MIN_COVERS = 2; // covers needed for the offer
const DIWALI_OFF = 200; // flat amount off (Rs.)

// Cart state for the logged-in user, joined with the latest products so rates are always current.
// Provides: lines, count, subtotal, discount, total, loading, drawer state and the cart actions.
export function CartProvider({ children }) {
  const { user } = useAuth();
  const showToast = useToast();
  const email = user?.email;
  const [items, setItems] = useState([]); // [{ productId, qty, device }]
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Reload cart + latest products (silent = no skeleton)
  const refresh = useCallback(
    async (silent = false) => {
      if (!email) {
        setItems([]);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const [c, p] = await Promise.all([cart.getCart(), getProducts()]);
        setItems(c);
        setProducts(p);
      } catch {
        showToast("Could not load your cart", "error");
      } finally {
        setLoading(false);
      }
    },
    [email, showToast]
  );

  useEffect(() => {
    if (!email) setDrawerOpen(false);
    refresh();
  }, [refresh, email]);

  // Cart lines with their product; unavailable = deleted, hidden or out of stock
  const lines = useMemo(
    () =>
      items.map((i) => {
        const product = products.find((p) => pid(p) === i.productId) || null;
        const status = !product || product.hidden ? "Not available" : product.stock === 0 ? "Out of stock" : "";
        const max = product ? maxQtyFor(product) : 1;
        return { ...i, qty: Math.min(i.qty, max), product, max, status, available: !status };
      }),
    [items, products]
  );

  // Totals only count available lines
  const live = lines.filter((l) => l.available);
  const subtotal = live.reduce((sum, l) => sum + l.product.newRate * l.qty, 0);
  const covers = live.reduce((sum, l) => sum + l.qty, 0);
  const discount = covers >= DIWALI_MIN_COVERS ? Math.min(DIWALI_OFF, subtotal) : 0;
  const total = Math.max(0, subtotal - discount);

  // Runs a service call, stores the new items, toasts errors. Returns true on success.
  const run = async (fn, successMsg) => {
    try {
      setItems(await fn());
      if (successMsg) showToast(successMsg);
      return true;
    } catch (e) {
      showToast(e.message || "Something went wrong", "error");
      return false;
    }
  };

  const value = {
    lines,
    count: covers,
    subtotal,
    discount,
    total,
    loading,
    refresh,
    drawerOpen,
    openDrawer: () => {
      setDrawerOpen(true);
      refresh(true); // pick up the latest rates
    },
    closeDrawer: () => setDrawerOpen(false),
    add: async (productId) => {
      const ok = await run(() => cart.addToCart(productId), "Added to cart");
      if (ok) refresh(true);
      return ok;
    },
    setQty: (line, qty) => run(() => cart.updateQty(line.productId, qty, line.max)),
    remove: (productId) => run(() => cart.removeFromCart(productId)),
    clear: () => run(() => cart.clearCart()),
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
export { DIWALI_OFF };
