// The only place that calls fetch. Every service file goes through apiRequest().
import { API_URL } from "../config/api.js";
import { clearAdminSession, clearSession, currentScope, getToken, saveUserToken } from "./session.js";

// Error that carries the HTTP status. `handled` = 401 / 403 were already dealt with globally.
export class HttpError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// App-level reactions to 401 / 403 (set once by <ApiEvents />, which can navigate and show toasts)
// Both handlers receive the scope ("user" | "admin") of the request that failed
let handlers = { onUnauthorized: () => {}, onForbidden: () => {} };
// "Server is down" screen: the error boundary subscribes here; apiRequest() fires it on network / 5xx failures
const downListeners = new Set();
export const subscribeServerDown = (fn) => {
  downListeners.add(fn);
  return () => downListeners.delete(fn);
};
const reportServerDown = () => downListeners.forEach((fn) => fn());

export const setApiHandlers = (h) => {
  handlers = { ...handlers, ...h };
};

let userTokenRotation;

export function requestWithUserTokenRotation(path, options) {
  const token = getToken("user");
  const result = apiRequest(path, { ...options, scope: "user", rotatesUserToken: true }).then((data) => {
    if (typeof data?.token !== "string" || !data.token) throw new HttpError("Something went wrong", 0);
    if (getToken("user") === token) saveUserToken(data.token);
    return data;
  });
  userTokenRotation = { token, result };
  const finish = () => {
    if (userTokenRotation?.result === result) userTokenRotation = undefined;
  };
  void result.then(finish, finish);
  return result;
}

/**
 * apiRequest("/products", { method, body, auth })
 * - body: plain object (sent as JSON) or FormData (Content-Type is set by the browser)
 * - attaches "Authorization: Bearer <token>" automatically when a token is saved
 * - returns the parsed JSON; throws an Error with the server's "message" on failure
 * - scope: "user" | "admin" picks which saved login is sent (default: admin pages use the admin one)
 * - 401: clears that saved login and redirects (store: /login, admin: /admin/login). 403: store toast "Not allowed".
 *   Pass { skipAuthHandling: true } to just get the error (login, signup, session check).
 */
export async function apiRequest(path, {
  method = "GET", body, skipAuthHandling = false, localErrors = false, credentials = "same-origin", scope = currentScope(), rotatesUserToken = false,
} = {}) {
  const token = getToken(scope);
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      credentials,
      headers: {
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
  } catch (e) {
    console.error(`API network error: ${method} ${path}`, e);
    if (!localErrors) reportServerDown();
    throw new HttpError("Something went wrong", 0);
  }

  const data = await res.json().catch(() => null);
  if (res.ok) return data;

  if (res.status >= 500 && !localErrors) {
    console.error(`API server error ${res.status}: ${method} ${path}`, data);
    reportServerDown();
    throw new HttpError("Something went wrong", res.status);
  }

  const err = new HttpError(data?.message || "Something went wrong", res.status);
  if (localErrors) {
    err.verification = data?.verification;
    err.blockedUntil = data?.blockedUntil;
    err.expired = data?.expired;
  }
  if (!skipAuthHandling) {
    if (res.status === 401) {
      // This request may have used the old token while the new one was on its way.
      if (scope === "user" && !rotatesUserToken && userTokenRotation?.token === token) {
        await userTokenRotation.result.catch(() => {});
      }
      if (getToken(scope) === token) {
        scope === "admin" ? clearAdminSession() : clearSession();
        handlers.onUnauthorized(scope);
      }
      err.handled = true;
    } else if (res.status === 403) {
      if (scope === "admin") clearAdminSession();
      handlers.onForbidden(scope);
      err.handled = true;
    }
  }
  throw err;
}
