// Auth through the API. The role always comes from the server.
// Store user: token + user in localStorage. Admin: token only, in sessionStorage (see session.js).
import { apiRequest, requestWithUserTokenRotation } from "./apiClient.js";
import { clearAdminSession, clearSession, getSavedUser, getToken, saveAdminToken, saveSession, saveUser } from "./session.js";

const VERIFICATION_KEY = "pendingEmailVerification";

export function readPendingVerification() {
  try {
    return JSON.parse(sessionStorage.getItem(VERIFICATION_KEY));
  } catch {
    return null;
  }
}

export function savePendingVerification(verification) {
  try {
    if (verification) sessionStorage.setItem(VERIFICATION_KEY, JSON.stringify(verification));
    else sessionStorage.removeItem(VERIFICATION_KEY);
  } catch {
    // Verification can continue on the current page with the route state.
  }
}

// Accepts { token, user } or a flat { token, _id, name, email, role }
function startSession(data) {
  const { token, user, ...rest } = data || {};
  const u = user || rest;
  if (!token || !u?.email) throw new Error("Unexpected response from the server");
  if (u.role === "admin") throw new Error("Please use the admin login"); // the store never holds an admin session
  saveSession(token, u);
  savePendingVerification(null);
  return getSavedUser();
}

const noRedirect = { skipAuthHandling: true }; // wrong password is not an expired session

export function signup(name, email, password, lang) {
  return apiRequest("/auth/signup", { method: "POST", body: { name, email, password, lang }, ...noRedirect });
}

export async function login(email, password, lang) {
  const data = await apiRequest("/auth/login", { method: "POST", body: { email, password, lang }, ...noRedirect });
  return data.verification ? data : startSession(data);
}

const verificationRequest = (path, body) =>
  apiRequest(`/auth/${path}`, { method: "POST", body, ...noRedirect, localErrors: true });

export async function verifyEmail(token, code) {
  return startSession(await verificationRequest("verify-email", { token, code }));
}

export function resendOtp(token, lang) {
  return verificationRequest("resend-otp", { token, lang });
}

export function changeEmail(token, email, lang) {
  return verificationRequest("change-email", { token, email, lang });
}

const passwordResetRequest = (path, body) => apiRequest(`/auth/password-reset/${path}`, {
  method: "POST", body, ...noRedirect, localErrors: true, credentials: "include",
});

export function requestResetCode(email, lang) {
  return passwordResetRequest("request", { email, lang });
}

export async function verifyResetCode(email, code) {
  const result = await passwordResetRequest("verify", { email, code });
  return result.session ? { user: startSession(result.session) } : result;
}

export function setNewPassword(email, password, confirmPassword) {
  return passwordResetRequest("password", { email, password, confirmPassword });
}

export async function changePassword(currentPassword, newPassword, confirmNewPassword, lang) {
  const data = await requestWithUserTokenRotation("/auth/me/password", {
    method: "PUT",
    body: { currentPassword, newPassword, confirmNewPassword, lang },
    localErrors: true,
  });
  return data.message;
}

// Admin login: only the token is kept (sessionStorage). Returns the admin user from the server.
export async function adminLogin(email, password) {
  const data = await apiRequest("/auth/admin-login", { method: "POST", body: { email, password }, ...noRedirect, scope: "admin" });
  if (!data?.token || data.user?.role !== "admin") throw new Error("Email or password is incorrect");
  saveAdminToken(data.token);
  return data.user;
}

// On app start: asks the server (GET /auth/me) who the saved admin token belongs to.
// The admin is only valid if the SERVER answers role "admin". Missing / expired / invalid token -> cleared, null.
// If the server cannot be reached the panel stays closed (null) and the token is kept for the next try.
export async function verifyAdminSession() {
  if (!getToken("admin")) return null;
  try {
    const data = await apiRequest("/auth/me", { ...noRedirect, scope: "admin" });
    const user = data?.user || data;
    if (user?.role === "admin") return user;
    clearAdminSession();
  } catch (e) {
    if (e.status === 401 || e.status === 403) clearAdminSession();
  }
  return null;
}

export function adminLogout() {
  clearAdminSession();
}

export async function logout() {
  clearSession();
}

// The saved user, or null when logged out
export async function getCurrentUser() {
  return getSavedUser();
}

// On app start: checks the saved token with GET /auth/me. Invalid token -> logged out.
// If the server is unreachable the saved user is kept.
export async function verifySession() {
  if (!getSavedUser()) return null;
  try {
    const data = await apiRequest("/auth/me", { ...noRedirect, scope: "user" });
    saveUser(data?.user || data);
  } catch (e) {
    if (e.status === 401 || e.status === 403) {
      clearSession();
      return null;
    }
  }
  return getSavedUser();
}
