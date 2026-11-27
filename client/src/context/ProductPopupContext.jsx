import { createContext, useContext, useState } from "react";
import ProductModal from "../components/ProductModal.jsx";

const ProductPopupContext = createContext(() => {});

// One product popup for the whole app. openProduct(card) shows it; the URL never changes.
export function ProductPopupProvider({ children }) {
  const [product, setProduct] = useState(null);
  return (
    <ProductPopupContext.Provider value={setProduct}>
      {children}
      {product && <ProductModal product={product} onClose={() => setProduct(null)} />}
    </ProductPopupContext.Provider>
  );
}

export const useProductPopup = () => useContext(ProductPopupContext);
