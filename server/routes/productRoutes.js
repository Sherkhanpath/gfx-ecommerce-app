import { Router } from "express";
import {
  getProducts, getAllProducts, getProductById, createProduct, updateProduct, toggleVisibility, deleteProduct,
} from "../controllers/productController.js";
import { protect, adminOnly } from "../middleware/auth.js";
import upload from "../middleware/productUpload.js";
import wrap from "../utils/wrap.js";

const router = Router();
const admin = [protect, adminOnly];

router.get("/", wrap(getProducts));
router.get("/admin/all", ...admin, wrap(getAllProducts)); // before "/:id"
router.get("/:id", wrap(getProductById));
router.post("/", ...admin, upload, wrap(createProduct));
router.put("/:id", ...admin, upload, wrap(updateProduct));
router.patch("/:id/visibility", ...admin, wrap(toggleVisibility));
router.delete("/:id", ...admin, wrap(deleteProduct));

export default router;
