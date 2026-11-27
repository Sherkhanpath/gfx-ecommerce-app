// DEMO: localStorage. Replace with API later.
// Cart per logged-in user, key "cart:<email>". Items: { productId, qty, device }.
// Only ids and quantities are stored; rates always come from the latest products.
import { HttpError } from "./apiClient.js";
import { getCurrentUser } from "./authService.js";
import { getProducts } from "./productService.js";
import { MAX_QTY, maxQtyFor, pid } from "../data/productCards.js";

const DELAY = 300; // fake network delay
const wait = (ms = DELAY) => new Promise((r) => setTimeout(r, ms));

async function cartKey() {
  const user = await getCurrentUser();
  if (!user) throw new HttpError("Please login to continue", 401);
  return `cart:${user.email}`;
}
const read = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const write = (key, items) => {
  localStorage.setItem(key, JSON.stringify(items));
  return items;
};

export async function getCart() {
  await wait();
  return read(await cartKey());
}

// Adds one more of a product (same product again = quantity + 1)
export async function addToCart(productId, qty = 1) {
  const key = await cartKey();
  const product = (await getProducts()).find((p) => pid(p) === productId);
  if (!product || product.hidden) throw new Error("This product is not available");
  if (product.stock === 0) throw new Error("Out of stock");
  const max = maxQtyFor(product);
  const items = read(key);
  const line = items.find((i) => i.productId === productId);
  if (line) {
    if (line.qty >= max) throw new Error(`You can add at most ${max} of this item`);
    line.qty = Math.min(line.qty + qty, max);
  } else {
    items.push({ productId, qty: Math.min(qty, max), device: "" }); // device: for a future module
  }
  return write(key, items);
}

// Sets the quantity (clamped between 1 and `max`)
export async function updateQty(productId, qty, max = MAX_QTY) {
  await wait(150);
  const key = await cartKey();
  const items = read(key).map((i) =>
    i.productId === productId ? { ...i, qty: Math.max(1, Math.min(qty, max)) } : i
  );
  return write(key, items);
}

export async function removeFromCart(productId) {
  await wait(150);
  const key = await cartKey();
  return write(key, read(key).filter((i) => i.productId !== productId));
}

export async function clearCart() {
  await wait(150);
  return write(await cartKey(), []);
}
