// Banners through the API. Send FormData for hero / slide saves (the real File, no manual Content-Type).
import { apiRequest } from "./apiClient.js";

// Public: { hero, slides, customise } with visible items only (customise / hero can be null)
export const getBanners = () => apiRequest("/banners");

// Admin only: { hero, slides, customise } including hidden ones
export const getAdminBanners = () => apiRequest("/banners/admin/all");

// formData fields: image (File). Creates the hero or replaces its image
export const saveHero = (formData) => apiRequest("/banners/hero", { method: "PUT", body: formData });

export const toggleHero = () => apiRequest("/banners/hero/visibility", { method: "PATCH" });

// formData fields: image (File), heading, label, buttonText
export const addSlide = (formData) => apiRequest("/banners/slides", { method: "POST", body: formData });

// Same fields; image is optional (omit it to keep the current picture)
export const updateSlide = (id, formData) => apiRequest(`/banners/slides/${id}`, { method: "PUT", body: formData });

export const deleteSlide = (id) => apiRequest(`/banners/slides/${id}`, { method: "DELETE" });

export const toggleSlide = (id) => apiRequest(`/banners/slides/${id}/visibility`, { method: "PATCH" });

// ids = every slide id in the new order
export const reorderSlides = (ids) => apiRequest("/banners/slides/reorder", { method: "PATCH", body: { ids } });

// Customise banner: one picture shown in the "Customise Your Phone Case" place
export const saveCustomise = (formData) => apiRequest("/banners/customise", { method: "PUT", body: formData });

export const toggleCustomise = () => apiRequest("/banners/customise/visibility", { method: "PATCH" });

export const deleteCustomise = () => apiRequest("/banners/customise", { method: "DELETE" });
