// Which home modules (top, nameVibe, deal, all, reels) are visible to users, and the Customize config. Changing needs the admin login.
import { apiRequest } from "./apiClient.js";

// { top, nameVibe, deal, all, reels }: true = visible
export const getSections = () => apiRequest("/sections");

export const setSectionVisible = (key, visible) => apiRequest(`/sections/${key}`, { method: "PUT", body: { visible } });

// { modules: [{ key, defaultTitle, titleEn, titleHi, visible, limit }] } in display order
export const getModuleConfig = () => apiRequest("/sections/config");

// modules: [{ key, titleEn, titleHi, visible, limit }] in the order to save
export const saveModuleConfig = (modules) => apiRequest("/sections/config", { method: "PUT", body: { modules } });

// Category menu: [{ key, titleEn, titleHi, count }] (sections with Active products only)
export const getCategories = () => apiRequest("/sections/categories", { localErrors: true });

// { key, titleEn, titleHi, count, products } for one section's Active products
export const getCategoryProducts = (key, options) => apiRequest(`/sections/categories/${encodeURIComponent(key)}/products`, options);
