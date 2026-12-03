import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
const Home = lazy(() => import("./pages/Home.jsx"));
const Covers = lazy(() => import("./pages/Covers.jsx"));
const DeviceCover = lazy(() => import("./pages/DeviceCover.jsx"));
const Login = lazy(() => import("./pages/Login.jsx"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail.jsx"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword.jsx"));
const AdminLogin = lazy(() => import("./pages/AdminLogin.jsx"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard.jsx"));
const Cart = lazy(() => import("./pages/Cart.jsx"));
const Profile = lazy(() => import("./pages/Profile.jsx"));
const ViewAll = lazy(() => import("./pages/ViewAll.jsx"));
const CategoryPage = lazy(() => import("./pages/CategoryPage.jsx"));
const ProductDetailPage = lazy(() => import("./pages/ProductDetailPage.jsx"));
const NotFound = lazy(() => import("./pages/NotFound.jsx"));
const Wishlist = lazy(() => import("./pages/Wishlist.jsx"));
import ProtectedRoute, { RequireUser } from "./components/ProtectedRoute.jsx";
import CartDrawer from "./components/CartDrawer.jsx";
import ApiEvents from "./components/ApiEvents.jsx";
import PendingActionRunner from "./components/PendingActionRunner.jsx";
import PhoneSelectorModal from "./components/PhoneSelectorModal.jsx";
import ScrollToTop from "./components/ScrollToTop.jsx";

export default function App() {
  const { pathname } = useLocation();
  // The glass effect (index.css) is for the user side only: mark the admin pages
  useEffect(() => {
    document.documentElement.toggleAttribute("data-admin", pathname.startsWith("/admin"));
  }, [pathname]);
  return (
    // key = pathname: the error screen clears when the user moves to another page
    <ErrorBoundary key={pathname} listenApi>
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-gray-500">Loading...</div>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/covers" element={<Covers />} />
        <Route path="/device-cover" element={<DeviceCover />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/profile" element={<RequireUser><Profile /></RequireUser>} />
        <Route path="/section/:name" element={<ViewAll />} />
        <Route path="/category/:key" element={<CategoryPage />} />
        <Route path="/product/:id" element={<ProductDetailPage />} />
        <Route path="/couple-case" element={<ViewAll module="coupleCase" />} />
        <Route path="/name-case" element={<ViewAll module="nameCase" />} />
        <Route path="/cart" element={<RequireUser><Cart /></RequireUser>} />
        <Route path="/wishlist" element={<RequireUser><Wishlist /></RequireUser>} />
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
      {/* Global: phone selector modal and scroll-to-top button */}
      <PhoneSelectorModal />
      <ScrollToTop />
      <ApiEvents />
      <CartDrawer />
      <PendingActionRunner />
    </ErrorBoundary>
  );
}
