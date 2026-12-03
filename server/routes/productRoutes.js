import { Router } from "express";
import {
  getProducts, getAllProducts, getProductById, createProduct, updateProduct, toggleVisibility, deleteProduct,
  previewCoverPilot, previewTShirt,
} from "../controllers/productController.js";
import { protect, adminOnly } from "../middleware/auth.js";
import upload from "../middleware/productUpload.js";
import { imageUpload, MB } from "../utils/imageCheck.js";
import wrap from "../utils/wrap.js";

const router = Router();
const admin = [protect, adminOnly];

router.get("/", wrap(getProducts));
router.get("/admin/all", ...admin, wrap(getAllProducts)); // before "/:id"
router.get("/:id", wrap(getProductById));
router.post("/t-shirt/preview", ...admin, imageUpload([{ name: "image" }], { single: true }), wrap(previewTShirt));
router.post("/:id/cover-variants/preview", ...admin, imageUpload([{ name: "image", maxBytes: 10 * MB }], { single: true }), wrap(previewCoverPilot));
router.post("/", ...admin, upload, wrap(createProduct));
router.put("/:id", ...admin, upload, wrap(updateProduct));
router.patch("/:id/visibility", ...admin, wrap(toggleVisibility));
router.delete("/:id", ...admin, wrap(deleteProduct));

export default router;
