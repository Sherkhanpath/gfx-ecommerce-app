// Modules the admin created from the Add Product form: [{ key, title }]
import { apiRequest } from "./apiClient.js";

export const getModules = () => apiRequest("/modules");
