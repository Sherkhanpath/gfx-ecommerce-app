import { Router } from "express";
import {
  getBanners, getAdminBanners, saveHero, toggleHero, saveCustomise, toggleCustomise, deleteCustomise,
  addSlide, updateSlide, toggleSlide, reorderSlides, deleteSlide,
} from "../controllers/bannerController.js";
import { protect, adminOnly } from "../middleware/auth.js";
import upload from "../middleware/upload.js";
import wrap from "../utils/wrap.js";

const router = Router();
const admin = [protect, adminOnly];

router.get("/", wrap(getBanners));
router.get("/admin/all", ...admin, wrap(getAdminBanners));
router.put("/hero", ...admin, upload, wrap(saveHero));
router.patch("/hero/visibility", ...admin, wrap(toggleHero));
router.put("/customise", ...admin, upload, wrap(saveCustomise));
router.patch("/customise/visibility", ...admin, wrap(toggleCustomise));
router.delete("/customise", ...admin, wrap(deleteCustomise));
router.post("/slides", ...admin, upload, wrap(addSlide));
router.patch("/slides/reorder", ...admin, wrap(reorderSlides)); // before "/slides/:id/..."
router.put("/slides/:id", ...admin, upload, wrap(updateSlide));
router.patch("/slides/:id/visibility", ...admin, wrap(toggleSlide));
router.delete("/slides/:id", ...admin, wrap(deleteSlide));

export default router;
