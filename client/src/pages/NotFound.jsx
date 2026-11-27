import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";

// Shown for any unknown URL (navbar and footer stay visible)
export default function NotFound() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  return (
    <>
      <Navbar />
      <main className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
        <p className="text-6xl font-extrabold text-[#E8731A]">404</p>
        <h1 className="mt-3 text-2xl font-bold text-maroon">{t("Page not found")}</h1>
        <button
          onClick={() => navigate("/")}
          className="mt-6 rounded-lg bg-[#E8731A] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
        >
          {t("Go to Home")}
        </button>
      </main>
      <Footer />
    </>
  );
}
