import { Router } from "express";
import { register, login, verifyEmail, resendOtp, changeEmail, adminLogin, getMe, changePassword, verifyDeletionPassword, deleteAccount, uploadPhoto, removePhoto } from "../controllers/authController.js";
import { logResetRequestError, requestResetCode, verifyResetCode, setNewPassword } from "../controllers/passwordResetController.js";
import { protect } from "../middleware/auth.js";
import { imageUpload, MB } from "../utils/imageCheck.js";
import wrap from "../utils/wrap.js";
import rateLimit from "../utils/rateLimit.js";

const router = Router();
const sendLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 30 });
const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 60 });
const verifyLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 30 });
// Auth requests can contain secrets. Keep database and SMTP diagnostics out of responses and logs.
const storeAuth = (handler, onError) => async (req, res) => {
  try {
    await handler(req, res);
  } catch (error) {
    onError?.(error);
    res.status(500).json({ message: "Something went wrong" });
  }
};

router.post("/signup", sendLimit, storeAuth(register));
router.post("/register", sendLimit, storeAuth(register)); // old name, kept
router.post("/login", loginLimit, storeAuth(login));
router.post("/verify-email", verifyLimit, storeAuth(verifyEmail));
router.post("/resend-otp", sendLimit, storeAuth(resendOtp));
router.post("/change-email", sendLimit, storeAuth(changeEmail));
router.post("/password-reset/request", rateLimit({ windowMs: 60 * 60 * 1000, max: 30 }), storeAuth(requestResetCode, logResetRequestError));
router.post("/password-reset/verify", rateLimit({ windowMs: 15 * 60 * 1000, max: 30 }), storeAuth(verifyResetCode));
router.post("/password-reset/password", rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }), storeAuth(setNewPassword));
// 10 tries per 15 minutes per IP
router.post("/admin-login", rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: "Too many attempts. Try again in a few minutes." }), wrap(adminLogin));
router.get("/me", protect, getMe);
router.put("/me/password", protect, storeAuth(changePassword));
router.post("/me/deletion/verify", protect, verifyLimit, storeAuth(verifyDeletionPassword));
router.delete("/me", protect, storeAuth(deleteAccount));
// Profile photo: JPG / PNG / WebP, max 2 MB. Always the logged-in user's own photo (no id in the URL).
const photoUpload = imageUpload([{ name: "image", maxBytes: 2 * MB }], { single: true });
router.put("/me/photo", protect, photoUpload, wrap(uploadPhoto));
router.delete("/me/photo", protect, wrap(removePhoto));

export default router;
