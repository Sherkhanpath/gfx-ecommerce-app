import { useCallback } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useLoginModal } from "../context/LoginModalContext.jsx";
import { savePending } from "../utils/pendingAction.js";

// Login gate. requireLogin(action) returns true when the user is logged in.
// For a guest it saves the pending action (if any), opens the login POPUP (no page change) and returns false.
export default function useRequireLogin() {
  const { user, ready } = useAuth();
  const openLoginModal = useLoginModal();
  const { pathname, search } = useLocation();

  return useCallback(
    (action) => {
      if (user) return true;
      if (!ready) return false; // session still being checked
      if (action) savePending({ ...action, returnPath: pathname + search });
      openLoginModal();
      return false;
    },
    [user, ready, openLoginModal, pathname, search]
  );
}
