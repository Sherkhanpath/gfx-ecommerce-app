import { useCallback, useEffect, useState } from "react";
import { getAdminProducts, getProducts } from "../services/productService.js";

// Loads products through the service: { products, loading, error, reload }
// options: { section: "top" | "nameVibe" | "deal", admin: true } (admin = include hidden products)
export default function useProducts({ section, admin = false } = {}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // load(true) refreshes without showing the skeleton again
  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        setProducts(admin ? await getAdminProducts() : await getProducts(section));
      } catch (e) {
        setError(e);
      } finally {
        setLoading(false);
      }
    },
    [section, admin]
  );

  useEffect(() => {
    load();
  }, [load]);

  return { products, loading, error, reload: load };
}
