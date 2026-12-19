// DEMO: localStorage. Replace with API later.
// Profile stays on this device for now: a changed name is saved as "profile:<email>".
import { HttpError, apiRequest } from "./apiClient.js";
import { getCurrentUser } from "./authService.js";
import { saveUser, setLocalName } from "./session.js";

export const verifyDeletionPassword = (currentPassword) =>
  apiRequest("/auth/me/deletion/verify", {
    method: "POST", scope: "user", localErrors: true, body: { currentPassword },
  });

export const deleteAccount = (proof, reason) =>
  apiRequest("/auth/me", {
    method: "DELETE", scope: "user", localErrors: true, body: { proof, reason },
  });

// { name, email, role }
export async function getProfile() {
  const user = await getCurrentUser();
  if (!user) throw new HttpError("Please login to continue", 401);
  return user;
}

// Saves a new display name (min 2 characters) and returns the updated user
export async function updateName(name) {
  const user = await getProfile();
  const clean = String(name || "").trim();
  if (clean.length < 2) throw new Error("Name must be at least 2 characters");
  setLocalName(user.email, clean);
  return { ...user, name: clean };
}

// Photo: the server returns { user } with the new photo URL; the saved user is updated to match
export async function uploadPhoto(blob) {
  const form = new FormData();
  form.append("image", blob, "photo.jpg");
  const data = await apiRequest("/auth/me/photo", { method: "PUT", body: form, scope: "user" });
  saveUser(data.user);
  return data.user;
}

export async function removePhoto() {
  const data = await apiRequest("/auth/me/photo", { method: "DELETE", scope: "user" });
  saveUser(data.user);
  return data.user;
}
