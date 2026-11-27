import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowUp } from "lucide-react";

// Floating button (appears after 400px). Sits above the WhatsApp button (bottom-5) so they never overlap.
// Also resets the scroll position on every route change.
export default function ScrollToTop() {
  const [visible, setVisible] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!visible) return null;
  return (
    <button
      aria-label="Scroll to top"
      onClick={() => window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })}
      className="animate-fade-in fixed bottom-24 right-6 z-40 rounded-full bg-[#4A0E1E] p-3 text-white shadow-lg ring-2 ring-white transition-transform hover:scale-110 dark:ring-gray-700"
    >
      <ArrowUp size={20} />
    </button>
  );
}
