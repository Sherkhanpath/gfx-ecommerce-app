import { createContext, useCallback, useContext, useRef, useState } from "react";
import { useLanguage } from "../context/LanguageContext.jsx";

const ToastContext = createContext(() => {});

// useToast() returns showToast(message, type?). type is "success" (default) or "error".
// The message disappears after ~2.5 seconds.
export function ToastProvider({ children }) {
  const { t } = useLanguage();
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2500);
  }, []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[80] flex justify-center px-4">
        {toast && (
          <div
            className={`animate-scale-in rounded-full px-5 py-2.5 text-sm font-medium text-white shadow-lg ring-1 ring-white/20 ${
              toast.type === "error" ? "bg-red-600" : "bg-gray-900"
            }`}
          >
            {t(toast.message)}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
