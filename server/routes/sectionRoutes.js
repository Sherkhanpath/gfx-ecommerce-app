import { Router } from "express";
import { protect, adminOnly } from "../middleware/auth.js";
import wrap from "../utils/wrap.js";
import { getSections, setSection, getConfig, saveConfig, getCategories, getCategoryProducts } from "../controllers/sectionController.js";

const router = Router();

router.get("/", wrap(getSections));
router.get("/config", wrap(getConfig)); // before "/:key"
router.get("/categories", wrap(getCategories));
router.get("/categories/:key/products", wrap(getCategoryProducts));
router.put("/config", protect, adminOnly, wrap(saveConfig));
router.put("/:key", protect, adminOnly, wrap(setSection));

export default router;
