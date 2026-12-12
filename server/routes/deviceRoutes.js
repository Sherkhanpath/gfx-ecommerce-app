import { Router } from "express";
import { protect, adminOnly } from "../middleware/auth.js";
import wrap from "../utils/wrap.js";
import { imageUpload, MB } from "../utils/imageCheck.js";
import { approveTemplate, getModels, getPublic, getAdmin, previewTemplateReplacement, setTemplate, removeTemplate, setSideTemplate, removeSideTemplate } from "../controllers/deviceController.js";

const router = Router();
const admin = [protect, adminOnly];

// Template upload: one PNG ("template" field), max 3 MB. Checked by bytes and extension.
const templateField = { name: "template", allowed: ["image/png"], maxBytes: 3 * MB };
const template = imageUpload([templateField], { single: true });
const templatePreview = imageUpload([templateField, { name: "image", maxBytes: 10 * MB }]);

// Fixed paths first, "/:modelId" last
router.get("/models", wrap(getModels));
router.get("/admin", ...admin, wrap(getAdmin));
router.put("/template/:modelId", ...admin, template, wrap(setTemplate));
router.post("/template/:modelId/preview", ...admin, templatePreview, wrap(previewTemplateReplacement));
router.post("/template/:modelId/approve", ...admin, template, wrap(approveTemplate));
router.delete("/template/:modelId", ...admin, wrap(removeTemplate));
router.put("/side-template/:kind", ...admin, template, wrap(setSideTemplate));
router.delete("/side-template/:kind", ...admin, wrap(removeSideTemplate));
router.get("/:modelId", wrap(getPublic));

export default router;
