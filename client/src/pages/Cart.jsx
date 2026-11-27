import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import WhatsAppButton from "../components/WhatsAppButton.jsx";
import { CartBody } from "../components/CartDrawer.jsx";
import { useCart } from "../context/CartContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";

// /cart: the same cart as the drawer, as a full page (login required, see App.jsx)
export default function Cart() {
  const { t } = useLanguage();
  const { refresh } = useCart();
  const navigate = useNavigate();

  // Always show the latest rates
  useEffect(() => {
    refresh(true);
  }, [refresh]);

  return (
    <>
      <Navbar />
      <main className="mx-auto min-h-[50vh] max-w-2xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-bold text-maroon md:text-3xl">{t("Your Cart")}</h1>
        <CartBody onContinue={() => navigate("/")} />
      </main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
