import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { DeviceProvider } from "./context/DeviceContext.jsx";
import { ToastProvider } from "./components/Toast.jsx";
import { WishlistProvider } from "./context/WishlistContext.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import { ProductPopupProvider } from "./context/ProductPopupContext.jsx";
import { LanguageProvider } from "./context/LanguageContext.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { LoginModalProvider } from "./context/LoginModalContext.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {/* Last safety net: also covers errors thrown by the providers / router themselves */}
    <ErrorBoundary>
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
        <AuthProvider>
          <DeviceProvider>
            <ToastProvider>
              <WishlistProvider>
                <CartProvider>
                  <ProductPopupProvider>
                    <LoginModalProvider>
                      <App />
                    </LoginModalProvider>
                  </ProductPopupProvider>
                </CartProvider>
              </WishlistProvider>
            </ToastProvider>
          </DeviceProvider>
        </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
