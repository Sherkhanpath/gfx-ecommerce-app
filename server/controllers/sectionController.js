import Setting from "../models/Setting.js";
import Product from "../models/Product.js";
import { BUILTIN_SECTIONS, customModules } from "../utils/modules.js";
import { isTShirtCategory, TSHIRT_CATEGORY, TSHIRT_CATEGORY_KEY, TSHIRT_CATEGORY_PATTERN } from "../utils/tshirt.js";
import { MODULE_PRODUCT_FILTER, PUBLIC_PRODUCT_FIELDS, publicProduct } from "../utils/publicProducts.js";

export const KEYS = ["top", "nameVibe", "deal", "all", "reels", "coupleCase", "nameCase"];

// Visible or not: the Customize config wins, else the old per-section switch (true when nothing is saved)
const visibleOf = (doc, k) => {
  const saved = doc?.moduleConfig?.find((m) => m.key === k);
  return saved ? saved.visible !== false : doc?.sections?.[k] !== false;
};
// { top, nameVibe, deal, reels } with true for anything not saved yet
const read = (doc) => Object.fromEntries([...KEYS, ...(doc?.customModules || []).map((m) => m.key)].map((k) => [k, visibleOf(doc, k)]));

const TITLES = {
  top: "Top Selling Products",
  nameVibe: "Your Name, Your Vibe",
  deal: "Exclusive Deal Of The Week",
  all: "All Products",
  reels: "Instagram Reels",
  coupleCase: "Couple Case",
  nameCase: "Name Case",
};
const DEFAULT_LIMIT = 8;

// Every module with its config, in the saved order. Modules without a saved entry get the defaults
// (current order, visible, own title, limit 8); a module created later is placed before the reels.
function buildConfig(doc) {
  const custom = (doc?.customModules || []).map((m) => ({ key: m.key, title: m.title }));
  const titleOf = Object.fromEntries([...Object.entries(TITLES), ...custom.map((m) => [m.key, m.title])]);
  const defaults = ["top", "all", "nameVibe", "deal", ...custom.map((m) => m.key), "reels", "coupleCase", "nameCase"];
  const order = (doc?.moduleConfig || []).map((m) => m.key).filter((k) => titleOf[k]);
  for (const k of defaults) {
    if (order.includes(k)) continue;
    const at = order.indexOf("reels");
    if (at === -1) order.push(k);
    else order.splice(at, 0, k);
  }
  return order.map((key) => {
    const saved = doc?.moduleConfig?.find((m) => m.key === key);
    return {
      key,
      defaultTitle: titleOf[key],
      titleEn: saved?.titleEn || titleOf[key],
      titleHi: saved?.titleHi || "",
      visible: visibleOf(doc, key),
      limit: saved?.limit >= 1 ? saved.limit : DEFAULT_LIMIT,
    };
  });
}

// GET /api/sections/config  (public) -> { modules: [{ key, defaultTitle, titleEn, titleHi, visible, limit }] } in display order
export const getConfig = async (req, res) => {
  res.json({ modules: buildConfig(await Setting.findOne()) });
};

// PUT /api/sections/config  body { modules: [{ key, titleEn, titleHi, visible, limit }] }  (admin): saves order (array order), visibility, titles and limit
export const saveConfig = async (req, res) => {
  const list = req.body?.modules;
  if (!Array.isArray(list)) return res.status(400).json({ message: "modules must be a list" });
  const known = buildConfig(await Setting.findOne()).map((m) => m.key);
  const seen = new Set();
  const clean = [];
  for (const m of list) {
    if (!known.includes(m?.key) || seen.has(m.key)) return res.status(400).json({ message: "Unknown or repeated module" });
    seen.add(m.key);
    const limit = Number(m.limit);
    if (!Number.isInteger(limit) || limit < 1) return res.status(400).json({ message: "Product limit must be a whole number, 1 or more" });
    clean.push({
      key: m.key,
      titleEn: String(m.titleEn || "").trim().slice(0, 80),
      titleHi: String(m.titleHi || "").trim().slice(0, 80),
      visible: m.visible !== false,
      limit,
    });
  }
  // modules missing from the request keep their current place and settings, after the listed ones
  const current = buildConfig(await Setting.findOne());
  for (const c of current) {
    if (!seen.has(c.key)) clean.push({ key: c.key, titleEn: c.titleEn === c.defaultTitle ? "" : c.titleEn, titleHi: c.titleHi, visible: c.visible, limit: c.limit });
  }
  const sections = Object.fromEntries(clean.map((m) => [`sections.${m.key}`, m.visible])); // keeps the old visibility switches in step
  const doc = await Setting.findOneAndUpdate({}, { $set: { moduleConfig: clean, ...sections } }, { new: true, upsert: true });
  res.json({ modules: buildConfig(doc) });
};

// GET /api/sections  (public) which home modules are visible
export const getSections = async (req, res) => {
  res.json(read(await Setting.findOne()));
};

// PUT /api/sections/:key  body { visible: boolean }  (admin)
export const setSection = async (req, res) => {
  const { key } = req.params;
  if (!KEYS.includes(key) && !(await customModules()).some((m) => m.key === key)) return res.status(400).json({ message: "Unknown section" });
  if (typeof req.body.visible !== "boolean") return res.status(400).json({ message: "visible must be true or false" });
  const doc = await Setting.findOneAndUpdate({}, { $set: { [`sections.${key}`]: req.body.visible } }, { new: true, upsert: true });
  res.json(read(doc));
};

// Category menu: every product section (never Cover Device / All Products / Reels) in the stored order.
// Titles come from the Customize page (English falls back to the module's own title). Customize "Hidden" is ignored here.
const ACTIVE = { status: { $ne: "inactive" }, hidden: { $ne: true }, ...MODULE_PRODUCT_FILTER };
const shirtCategory = { key: TSHIRT_CATEGORY_KEY, titleEn: TSHIRT_CATEGORY, titleHi: "" };

async function categoryMenu() {
  const doc = await Setting.findOne();
  const sections = [
    ...BUILTIN_SECTIONS.map((key) => ({ key, title: TITLES[key] })),
    ...(doc?.customModules || []),
  ];
  const modules = [];
  const shirtSections = [];
  for (const { key, title } of sections) {
    const saved = doc?.moduleConfig?.find((m) => m.key === key);
    const titleEn = saved?.titleEn || title;
    const titleHi = saved?.titleHi || "";
    if (key === TSHIRT_CATEGORY_KEY || isTShirtCategory(titleEn) || isTShirtCategory(titleHi)) {
      shirtSections.push(key);
    } else {
      modules.push({ key, titleEn, titleHi });
    }
  }
  // Keep module memberships as stored. A product that matches both clauses appears once.
  const shirtMatch = { $or: [{ category: TSHIRT_CATEGORY_PATTERN }, { section: { $in: shirtSections } }] };
  return { modules, shirtSections, shirtMatch };
}

// GET /api/sections/categories  (public) -> [{ key, titleEn, titleHi, count }] only sections with at least one Active product
export const getCategories = async (req, res) => {
  const { modules, shirtMatch } = await categoryMenu();
  const [rows, count] = await Promise.all([
    Product.aggregate([{ $match: ACTIVE }, { $group: { _id: "$section", n: { $sum: 1 } } }]),
    Product.countDocuments({ ...ACTIVE, ...shirtMatch }),
  ]);
  const counts = new Map(rows.map(({ _id, n }) => [_id, n]));
  const categories = modules.map((module) => ({ ...module, count: counts.get(module.key) || 0 }));
  categories.push({ ...shirtCategory, count });
  res.json(categories.filter((category) => category.count > 0));
};

// GET /api/sections/categories/:key/products  (public) -> { key, titleEn, titleHi, count, products }
export const getCategoryProducts = async (req, res) => {
  const { key } = req.params;
  const { modules, shirtSections, shirtMatch } = await categoryMenu();
  const isShirt = key === TSHIRT_CATEGORY_KEY || shirtSections.includes(key);
  const cat = isShirt ? shirtCategory : modules.find((module) => module.key === key);
  if (!cat) return res.status(404).json({ message: "Section not found" });
  const match = isShirt ? shirtMatch : { section: cat.key };
  const products = await Product.find({ ...ACTIVE, ...match }).select(`${PUBLIC_PRODUCT_FIELDS} -createdAt`).sort({ createdAt: -1 });
  res.json({ ...cat, count: products.length, products: products.map((product) => publicProduct(product)) });
};
