// Products through the API. Send FormData for add / update (the real File object, no manual Content-Type).
import { apiRequest } from "./apiClient.js";

// Accepts an array or { products: [...] }
const toList = (data) => (Array.isArray(data) ? data : data?.products || []);
const one = (data) => data?.product || data;

// Public list. section = "top" | "nameVibe" | "deal" (optional)
export async function getProducts(section) {
  return toList(await apiRequest(`/products${section ? `?section=${encodeURIComponent(section)}` : ""}`));
}

export async function getProductById(id) {
  return one(await apiRequest(`/products/${encodeURIComponent(id)}`, { localErrors: true }));
}

// Paged public list: { total, products } (newest first). Options: { limit, skip }
export async function getProductsPage({ limit, skip } = {}) {
  const q = new URLSearchParams();
  if (limit) q.set("limit", limit);
  q.set("skip", skip || 0);
  const data = await apiRequest(`/products?${q}`);
  return { total: data.total ?? 0, products: data.products || [] };
}

// Admin only: every product, including hidden ones
export async function getAdminProducts() {
  return toList(await apiRequest("/products/admin/all"));
}

export async function previewTShirtImage(file) {
  const body = new FormData();
  body.append("image", file);
  return apiRequest("/products/t-shirt/preview", { method: "POST", body });
}

export function previewCoverVariants(id, data) {
  const product = id ? `/${encodeURIComponent(id)}` : "";
  return apiRequest(`/products${product}/cover-variants/preview`, {
    method: "POST", body: data, localErrors: true,
  });
}

// formData fields: name, device, section, oldRate, newRate, image (File)
export async function addProduct(formData) {
  return one(await apiRequest("/products", { method: "POST", body: formData }));
}

// Same fields; image is optional (omit it to keep the current picture)
export async function updateProduct(id, formData) {
  return one(await apiRequest(`/products/${id}`, { method: "PUT", body: formData }));
}

export async function publishCoverVariants(id, formData) {
  const product = id ? `/${encodeURIComponent(id)}` : "";
  return one(await apiRequest(`/products${product}`, { method: id ? "PUT" : "POST", body: formData, localErrors: true }));
}

export async function toggleVisibility(id) {
  return one(await apiRequest(`/products/${id}/visibility`, { method: "PATCH" }));
}

export async function deleteProduct(id) {
  return apiRequest(`/products/${id}`, { method: "DELETE" });
}

export function deleteProducts(ids) {
  return apiRequest("/products/admin/bulk", { method: "DELETE", body: { ids }, localErrors: true });
}
