import { useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import AuthForm from "../components/AuthForm.jsx";
import { GATE_MESSAGE, clearPending, getPending } from "../utils/pendingAction.js";

// Where to go after login: the saved returnPath (from the login gate) or "/"
function destination() {
  return getPending()?.returnPath || "/";
}

// Full login page. Opened from the profile icon (or after a session expires).
export default function Login() {
  const { user, ready } = useAuth();
  const { state } = useLocation();
  const notice = state?.message;

  // Opened directly (not through the login gate): forget any old pending action
  useEffect(() => {
    if (notice !== GATE_MESSAGE) clearPending();
  }, [notice]);

  // Logged in (now or already): leave /login
  if (!ready) return null;
  if (user) return <Navigate to={destination()} replace />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 px-4 py-8 font-sans">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lg sm:p-8">
        <AuthForm notice={notice} passwordChanged={state?.passwordChanged} />
      </div>
    </div>
  );
}
