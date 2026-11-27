import { Router } from "express";
import {
  getReels, getAdminReels, saveSettings, addReel, updateReel, toggleReel, reorderReels, deleteReel,
} from "../controllers/reelController.js";
import { protect, adminOnly } from "../middleware/auth.js";
import uploadVideo from "../middleware/uploadVideo.js";
import wrap from "../utils/wrap.js";

const router = Router();
const admin = [protect, adminOnly];

router.get("/", wrap(getReels));
router.get("/admin/all", ...admin, wrap(getAdminReels));
router.put("/settings", ...admin, wrap(saveSettings)); // before "/:id"
router.patch("/reorder", ...admin, wrap(reorderReels)); // before "/:id/visibility"
router.post("/", ...admin, uploadVideo, wrap(addReel));
router.put("/:id", ...admin, uploadVideo, wrap(updateReel));
router.patch("/:id/visibility", ...admin, wrap(toggleReel));
router.delete("/:id", ...admin, wrap(deleteReel));

export default router;
