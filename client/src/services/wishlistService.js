// DEMO: localStorage. Replace with API later.
// Wishlist per logged-in user, key "wishlist:<email>". Stores a list of product ids.
import { HttpError } from "./apiClient.js";
import { getCurrentUser } from "./authService.js";

const DELAY = 300; // fake network delay
const wait = (ms = DELAY) => new Promise((r) => setTimeout(r, ms));

async function wishKey() {
  const user = await getCurrentUser();
  if (!user) throw new HttpError("Please login to continue", 401);
  return `wishlist:${user.email}`;
}
const read = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

// All saved product ids
export async function getWishlist() {
  await wait();
  return read(await wishKey());
}

// Adds the product if missing, removes it if present. Returns { ids, added }.
export async function toggleWishlist(productId) {
  await wait(150);
  const key = await wishKey();
  const ids = read(key);
  const added = !ids.includes(productId);
  const next = added ? [...ids, productId] : ids.filter((id) => id !== productId);
  localStorage.setItem(key, JSON.stringify(next));
  return { ids: next, added };
}
