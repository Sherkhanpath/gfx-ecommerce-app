import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "./Toast.jsx";
import { setApiHandlers } from "../services/apiClient.js";

// Connects API 401 / 403 responses to the UI (renders nothing)
export default function ApiEvents() {
  const navigate = useNavigate();
  const showToast = useToast();
  const { expireSession, expireAdmin } = useAuth();

  useEffect(() => {
    setApiHandlers({
      // Expired / invalid token: back to login with a message
      onUnauthorized: (scope) => {
        if (scope === "admin") {
          expireAdmin();
          return navigate("/admin/login", { replace: true });
        }
        expireSession();
        navigate("/login", { replace: true, state: { message: "Session expired, please log in again" } });
      },
      // Logged in but not allowed (an admin call that is refused ends the admin session)
      onForbidden: (scope) => {
        if (scope === "admin") {
          expireAdmin();
          return navigate("/admin/login", { replace: true });
        }
        showToast("Not allowed", "error");
        navigate("/", { replace: true });
      },
    });
  }, [navigate, showToast, expireSession, expireAdmin]);

  return null;
}
