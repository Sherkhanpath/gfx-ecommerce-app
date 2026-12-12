// Covers and model templates through the API (admin calls need the saved login; apiClient attaches the token).
import { apiRequest } from "./apiClient.js";

const enc = encodeURIComponent;

// ---- admin: covers ----
// Every cover, newest first; pass a model id to filter
export const getAdminCovers = (modelId) => apiRequest(`/covers/admin${modelId ? `?model=${enc(modelId)}` : ""}`);

// FormData: image, name, oldRate, newRate, models (JSON list)
export const addCover = (formData) => apiRequest("/covers", { method: "POST", body: formData });
export const updateCover = (id, formData) => apiRequest(`/covers/${id}`, { method: "PUT", body: formData });
export const deleteCover = (id) => apiRequest(`/covers/${id}`, { method: "DELETE" });
export const toggleCoverVisibility = (id) => apiRequest(`/covers/${id}/visibility`, { method: "PATCH" });

// ---- admin: templates ----
// { templates: { modelId: url }, sideTemplates: { apple, samsung, generic: url }, counts: { modelId: cover count } }
export const getAdminDevice = () => apiRequest("/device/admin");
export const getCoverTemplates = () => apiRequest("/device/admin?templatesOnly=1", { localErrors: true });

// PNG only, max 3 MB (checked again on the server)
export function saveTemplate(modelId, file) {
  const fd = new FormData();
  fd.append("template", file);
  return apiRequest(`/device/template/${enc(modelId)}`, { method: "PUT", body: fd });
}
export const removeTemplate = (modelId) => apiRequest(`/device/template/${enc(modelId)}`, { method: "DELETE" });
export const approveCoverTemplate = (modelId, body) => apiRequest(`/device/template/${enc(modelId)}/approve`, { method: "POST", body, localErrors: true });
export const previewCoverTemplate = (modelId, body) => apiRequest(`/device/template/${enc(modelId)}/preview`, { method: "POST", body, localErrors: true });

// Real side-view pictures per brand kind: "apple" | "samsung" | "generic" (PNG, max 3 MB)
export function saveSideTemplate(kind, file) {
  const fd = new FormData();
  fd.append("template", file);
  return apiRequest(`/device/side-template/${enc(kind)}`, { method: "PUT", body: fd });
}
export const removeSideTemplate = (kind) => apiRequest(`/device/side-template/${enc(kind)}`, { method: "DELETE" });

// ---- public ----
// { brands: [{ id, name, models: [{ id, name, hasTemplate, covers }] }] }
export const getDeviceModels = () => apiRequest("/device/models");

// { total, template, covers } for this exact model (random order, limit default 10, max 20)
export const getModelCovers = (modelId, limit = 10) => apiRequest(`/device/${enc(modelId)}?limit=${limit}`);
