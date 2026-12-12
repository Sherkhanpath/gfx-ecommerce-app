import { useNavigate } from "react-router-dom";
import { productDetailPath } from "../config.js";
import { useProductPopup } from "../context/ProductPopupContext.jsx";
import useRequireLogin from "./useRequireLogin.js";

export default function useOpenProduct(onPopup) {
  const navigate = useNavigate();
  const popup = useProductPopup();
  const requireLogin = useRequireLogin();
  return (product) => {
    const path = productDetailPath(product.id, Boolean(product.primaryMainUrl));
    if (path) return navigate(path);
    if (requireLogin({ type: "open-product", productId: product.id })) (onPopup ?? popup)(product);
  };
}
