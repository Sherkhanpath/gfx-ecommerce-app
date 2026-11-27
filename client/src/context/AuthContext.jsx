import { createContext, useContext, useEffect, useState } from "react";
import * as auth from "../services/authService.js";

const AuthContext = createContext(null);

// Provides { user, admin, ready, login, signup, logout, refreshUser, expireSession, adminLogin, adminLogout, expireAdmin }.
// `user` = store user, `admin` = the admin as answered by the server (never from saved data).
// `ready` turns true once both saved sessions have been verified with the server.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [ready, setReady] = useState(false);

  // On app start: verify the saved session (GET /auth/me)
  useEffect(() => {
    let alive = true;
    Promise.all([auth.verifySession(), auth.verifyAdminSession()]).then(([u, a]) => {
      if (!alive) return;
      setUser(u);
      setAdmin(a);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Each action returns the user so the caller can redirect; errors are thrown to the caller
  const remember = async (promise) => {
    const u = await promise;
    setUser(u);
    return u;
  };

  const value = {
    user,
    admin,
    ready,
    login: async (email, password, lang) => {
      const result = await auth.login(email, password, lang);
      if (!result.verification) setUser(result);
      return result;
    },
    signup: auth.signup,
    verifyEmail: (token, code) => remember(auth.verifyEmail(token, code)),
    verifyResetCode: async (email, code) => {
      const result = await auth.verifyResetCode(email, code);
      if (result.user) setUser(result.user);
      return result;
    },
    adminLogin: async (email, password) => {
      const a = await auth.adminLogin(email, password);
      setAdmin(a);
      return a;
    },
    adminLogout: () => {
      auth.adminLogout();
      setAdmin(null);
    },
    expireAdmin: () => setAdmin(null), // the API said 401 / 403: the admin token is already cleared
    refreshUser: async () => setUser(await auth.getCurrentUser()), // e.g. after a name change
    expireSession: () => setUser(null), // the API said 401: the saved login is already cleared
    logout: async () => {
      await auth.logout();
      setUser(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
