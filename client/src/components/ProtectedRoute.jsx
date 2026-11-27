import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { GATE_MESSAGE } from "../utils/pendingAction.js";

export const SESSION_EXPIRED = "Session expired, please log in again";

// Any logged-in user (cart / wishlist pages). Guests go to /login.
export function RequireUser({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace state={{ message: GATE_MESSAGE }} />;
  return children;
}

// Only lets the admin through. The admin comes from the server (GET /auth/me), never from saved data.
// No / expired / invalid session -> /admin/login.
export default function ProtectedRoute({ children }) {
  const { admin, ready } = useAuth();
  if (!ready) return null; // still asking the server
  if (admin?.role !== "admin") return <Navigate to="/admin/login" replace />;
  return children;
}
