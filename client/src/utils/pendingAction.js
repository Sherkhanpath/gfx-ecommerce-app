// Remembers what a guest tried to do, so it can run after login / signup.
// Shape: { type: "open-product" | "wishlist" | "add-to-cart", productId, returnPath }
const KEY = "pendingAction";

export const GATE_MESSAGE = "Please login to continue";

export function savePending(action) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(action));
  } catch {
    /* storage blocked: the action is simply not remembered */
  }
}

export function getPending() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function clearPending() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
