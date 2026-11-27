import { Router } from "express";
import { protect, adminOnly } from "../middleware/auth.js";
import wrap from "../utils/wrap.js";
import upload from "../middleware/upload.js";
import { createCover, updateCover, deleteCover, toggleVisibility, getAdminCovers } from "../controllers/coverController.js";

const router = Router();
const admin = [protect, adminOnly];

// All routes are admin only. Covers are never listed publicly here: the public page uses /api/device/:modelId
router.get("/admin", ...admin, wrap(getAdminCovers)); // before "/:id"
router.post("/", ...admin, upload, wrap(createCover));
router.put("/:id", ...admin, upload, wrap(updateCover));
router.patch("/:id/visibility", ...admin, wrap(toggleVisibility));
router.delete("/:id", ...admin, wrap(deleteCover));

export default router;
