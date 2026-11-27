// Instagram reels through the API. Send FormData for add / update (the real File, no manual Content-Type).
import { apiRequest } from "./apiClient.js";

// Public: { instagramUrl, reels } with visible reels only
export const getReels = () => apiRequest("/reels");

// Admin only: { instagramUrl, reels } including hidden ones
export const getAdminReels = () => apiRequest("/reels/admin/all");

// Saves the Instagram profile link (https://instagram.com/...)
export const saveSettings = (instagramUrl) => apiRequest("/reels/settings", { method: "PUT", body: { instagramUrl } });

// formData fields: video (File, mp4 / webm, max 15 MB), link (optional)
export const addReel = (formData) => apiRequest("/reels", { method: "POST", body: formData });

// Same fields; video is optional (omit it to keep the current video)
export const updateReel = (id, formData) => apiRequest(`/reels/${id}`, { method: "PUT", body: formData });

export const toggleReel = (id) => apiRequest(`/reels/${id}/visibility`, { method: "PATCH" });

// ids = every reel id in the new order
export const reorderReels = (ids) => apiRequest("/reels/reorder", { method: "PATCH", body: { ids } });

export const deleteReel = (id) => apiRequest(`/reels/${id}`, { method: "DELETE" });
