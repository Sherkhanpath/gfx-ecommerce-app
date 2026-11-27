import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { X } from "lucide-react";
import { useAuth } from "./AuthContext.jsx";
import { useLanguage } from "./LanguageContext.jsx";
import AuthForm from "../components/AuthForm.jsx";
import { GATE_MESSAGE } from "../utils/pendingAction.js";

const LoginModalContext = createContext(() => {});

// Provides openLoginModal(): shows the login form as a popup over the current page (guests only).
// The saved pending action runs after login (PendingActionRunner), so the guest stays on the same page.
export function LoginModalProvider({ children }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { t } = useLanguage();
  const openLoginModal = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);

  // Logged in (by this popup or any other way): close it
  useEffect(() => {
    if (user) setOpen(false);
  }, [user]);

  // Escape closes the popup
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <LoginModalContext.Provider value={openLoginModal}>
      {children}
      {open && !user && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 px-4 py-8"
          onMouseDown={(e) => e.target === e.currentTarget && close()}
        >
          <div role="dialog" aria-modal="true" className="relative max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl sm:p-8">
            <button aria-label={t("Close")} onClick={close} className="absolute right-3 top-3 rounded-full p-1 text-gray-500 hover:bg-gray-100">
              <X size={20} />
            </button>
            <AuthForm notice={GATE_MESSAGE} onLeave={close} />
          </div>
        </div>
      )}
    </LoginModalContext.Provider>
  );
}

export const useLoginModal = () => useContext(LoginModalContext);
