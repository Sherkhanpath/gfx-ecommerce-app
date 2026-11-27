import { Router } from "express";
import wrap from "../utils/wrap.js";
import { customModules } from "../utils/modules.js";

const router = Router();

// GET /api/modules  (public) the modules the admin created: [{ key, title }]
router.get("/", wrap(async (req, res) => res.json(await customModules())));

export default router;
