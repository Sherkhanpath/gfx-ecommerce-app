import { useState } from "react";
import ProductPhoto from "./ProductPhoto.jsx";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { Minus, Plus, X } from "lucide-react";
import { DIWALI_OFF, useCart } from "../context/CartContext.jsx";
import { useToast } from "./Toast.jsx";
import { formatPrice } from "../data/products.js";
import useDialog from "../hooks/useDialog.js";
import { useLanguage } from "../context/LanguageContext.jsx";

// Coupon box. Coupon feature on hold: every code is rejected and no discount is ever applied.
function CouponBox() {
  const { t } = useLanguage();
  const [code, setCode] = useState("");
  const [invalid, setInvalid] = useState(false);
  return (
    <div>
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setInvalid(false);
          }}
          placeholder={t("Coupon code")}
          aria-label={t("Coupon code")}
          className={`min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]/40 ${
            invalid ? "border-red-500" : "border-gray-300"
          }`}
        />
        <button
          type="button"
          onClick={() => setInvalid(true)}
          className="rounded-lg border-2 border-[#4A0E1E] px-4 py-2 text-sm font-semibold text-[#4A0E1E] hover:bg-[#4A0E1E] hover:text-white"
        >
          {t("Apply")}
        </button>
      </div>
      {invalid && <p className="mt-1 text-xs text-red-600">{t("Invalid code")}</p>}
    </div>
  );
}

// One cart row: image, name, rate, quantity +/- and Remove
function CartLine({ line }) {
  const { t } = useLanguage();
  const { setQty, remove } = useCart();
  const p = line.product;
  return (
    <li className={`flex gap-3 rounded-lg border border-gray-200 p-3 ${line.available ? "" : "bg-gray-50 opacity-80"}`}>
      {p ? (
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-gray-50"><ProductPhoto product={p} width={200} /></div>
      ) : (
        <div className="h-20 w-20 shrink-0 rounded-lg bg-gray-200" />
      )}
      <div className="min-w-0 flex-1 text-sm">
        <p className="line-clamp-2 font-semibold">{p ? p.name : t("Product removed")}</p>
        {line.available ? (
          <p className="mt-0.5 font-bold">{formatPrice(p.newRate)}</p>
        ) : (
          <p className="mt-0.5 font-semibold text-red-600">{t(line.status)}</p>
        )}
        <div className="mt-2 flex items-center justify-between">
          {line.available ? (
            <div className="flex items-center rounded-lg border border-gray-300">
              <button
                aria-label={t("Decrease quantity")}
                disabled={line.qty <= 1}
                onClick={() => setQty(line, line.qty - 1)}
                className="p-1.5 disabled:opacity-40"
              >
                <Minus size={14} />
              </button>
              <span className="w-8 text-center" aria-live="polite">{line.qty}</span>
              <button
                aria-label={t("Increase quantity")}
                disabled={line.qty >= line.max}
                onClick={() => setQty(line, line.qty + 1)}
                className="p-1.5 disabled:opacity-40"
              >
                <Plus size={14} />
              </button>
            </div>
          ) : (
            <span />
          )}
          <button onClick={() => remove(line.productId)} className="text-xs font-medium text-red-600 hover:underline">
            {t("Remove")}
          </button>
        </div>
      </div>
    </li>
  );
}

// Shared by the drawer and the /cart page: items, totals, coupon and checkout
export function CartBody({ onContinue }) {
  const { lines, loading, subtotal, discount, total } = useCart();
  const showToast = useToast();
  const { t } = useLanguage();

  if (loading && !lines.length)
    return (
      <div className="space-y-3" aria-hidden="true">
        {[0, 1].map((i) => <div key={i} className="skeleton h-28 rounded-lg" />)}
      </div>
    );

  if (!lines.length)
    return (
      <div className="py-12 text-center">
        <p className="text-lg font-semibold text-maroon">{t("Your cart is empty")}</p>
        <button onClick={onContinue} className="mt-4 rounded-lg bg-[#E8731A] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
          {t("Continue Shopping")}
        </button>
      </div>
    );

  return (
    <div className="space-y-5">
      <ul className="space-y-3">
        {lines.map((l) => <CartLine key={l.productId} line={l} />)}
      </ul>

      <div className="space-y-3 rounded-lg bg-gray-50 p-4 text-sm">
        <CouponBox />
        <div className="flex justify-between"><span>{t("Subtotal")}</span><span>{formatPrice(subtotal)}</span></div>
        {discount > 0 && (
          <div className="flex justify-between text-green-700">
            <span>{t("Diwali offer")}</span>
            <span>-₹{DIWALI_OFF}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-gray-200 pt-3 text-base font-bold">
          <span>{t("Total")}</span><span>{formatPrice(total)}</span>
        </div>
        <button
          onClick={() => showToast(t("Coming soon"))}
          className="w-full rounded-lg bg-[#E8731A] py-2.5 text-sm font-semibold text-white hover:opacity-90"
        >
          {t("Proceed to Checkout")}
        </button>
      </div>
    </div>
  );
}

// Right-side cart drawer, opened from the navbar cart icon
export default function CartDrawer() {
  const { drawerOpen, closeDrawer } = useCart();
  return drawerOpen ? <Drawer onClose={closeDrawer} /> : null;
}

function Drawer({ onClose }) {
  const ref = useDialog(onClose); // Esc closes, body scroll locked
  const navigate = useNavigate();
  const { t } = useLanguage();
  return createPortal(
    <div className="fixed inset-0 z-[60] flex justify-end" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="animate-fade-in absolute inset-0 bg-black/50" onClick={onClose} />
      <aside
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={t("Shopping cart")}
        tabIndex={-1}
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
          <h2 className="text-lg font-bold text-maroon">{t("Your Cart")}</h2>
          <div className="flex items-center gap-4">
            <Link to="/cart" onClick={onClose} className="text-sm text-[#4A0E1E] hover:underline">{t("View cart")}</Link>
            <button aria-label={t("Close cart")} onClick={onClose}><X size={22} /></button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <CartBody onContinue={() => { onClose(); navigate("/"); }} />
        </div>
      </aside>
    </div>,
    document.body
  );
}
