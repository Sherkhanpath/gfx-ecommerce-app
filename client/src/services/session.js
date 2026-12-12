// Saved logins. Two separate sessions that never mix:
//  - store user: token + user in localStorage (stays after the browser closes)
//  - admin: ONLY the token, in sessionStorage (ends when the tab / browser closes). The admin's name and role
//    are never saved: they always come from the server (GET /api/auth/me).
// Only the service files use this module.
const TOKEN_KEY = "token";
const USER_KEY = "user";
const ADMIN_KEY = "adminToken";

const readJson = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};

// Old versions kept the admin login in localStorage: remove it
(function purgeOldAdmin() {
  try {
    if (readJson(USER_KEY)?.role === "admin") {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
  } catch {
    /* storage blocked */
  }
})();

// Pages under /admin use the admin session, everything else the store session
export const isAdminArea = () => typeof window !== "undefined" && /^\/admin(\/|$)/.test(window.location.pathname);
export const currentScope = () => (isAdminArea() ? "admin" : "user");

export function getToken(scope = currentScope()) {
  try {
    return scope === "admin" ? sessionStorage.getItem(ADMIN_KEY) : localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

// ---- store user ----
// Saved user. A locally edited display name ("profile:<email>") overrides the server's name.
export function getSavedUser() {
  const user = readJson(USER_KEY);
  if (!user || !getToken("user")) return null;
  const local = readJson(`profile:${user.email}`);
  return local?.name ? { ...user, name: local.name } : user;
}

export function saveSession(token, user) {
  saveUserToken(token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function saveUserToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function saveUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

// ---- admin ----
export function saveAdminToken(token) {
  sessionStorage.setItem(ADMIN_KEY, token);
}

export function clearAdminSession() {
  try {
    sessionStorage.removeItem(ADMIN_KEY);
  } catch {
    /* storage blocked */
  }
}

// Profile name edits stay on this device for now (no API for them yet)
export function setLocalName(email, name) {
  const key = `profile:${email}`;
  localStorage.setItem(key, JSON.stringify({ ...readJson(key), name }));
}
