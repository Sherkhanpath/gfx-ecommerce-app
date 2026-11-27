import Product from "../models/Product.js";
import { deleteImage, uploadImage } from "../config/cloudinary.js";
import { prepareCoverArtwork } from "../utils/coverArtwork.js";
import { allSectionKeys, ensureModule } from "../utils/modules.js";
import { brandIdOf, isModelId, modelFullName } from "../utils/devices.js";

// Home "All Products" lists only these; Couple Case / Name Case products stay in their own module
const HOME_ALL = ["top", "nameVibe", "deal"];

// Discount % = ((old - new) / old) x 100, whole number
const discountOf = (oldRate, newRate) => Math.round(((oldRate - newRate) / oldRate) * 100);

// "modelIds" arrives as a JSON list or a comma separated string (multipart form); an old single "modelId" still works
function readModelIds(body) {
  let list = body.modelIds;
  if (typeof list === "string") {
    try {
      list = JSON.parse(list);
    } catch {
      list = list.split(",");
    }
  }
  if (!Array.isArray(list)) list = [];
  if (!list.length && body.modelId) list = [body.modelId];
  return [...new Set(list.map((m) => String(m).trim()).filter(Boolean))];
}

// Validates the text fields; returns { error } or { data }
function readFields(body, SECTIONS) {
  const description = String(body.description || "").trim();
  let device = String(body.device || "").trim();
  // Models: every id must exist. The display text, brand and first model come from the device list.
  const modelIds = readModelIds(body);
  if (modelIds.some((m) => !isModelId(m))) return { error: "Unknown model" };
  const modelId = modelIds[0] || "";
  const brand = brandIdOf(modelId);
  if (modelIds.length) {
    const names = modelIds.map(modelFullName);
    device = names.slice(0, 3).join(", ") + (names.length > 3 ? ` +${names.length - 3} more` : "");
  }
  const oldRate = Number(body.oldRate);
  const newRate = Number(body.newRate);
  if (!description) return { error: "Description is required" };
  const stock = Number(body.stock);
  if (body.stock === undefined || body.stock === "" || !Number.isInteger(stock) || stock < 0) return { error: "Stock must be a whole number, 0 or more" };
  if (!["active", "inactive"].includes(body.status)) return { error: "Status must be Active or Inactive" };
  if (!device) return { error: "Select a device and model" };
  if (!SECTIONS.includes(body.section)) return { error: "Select a module" };
  if (!(oldRate > 0)) return { error: "Old rate must be more than 0" };
  if (body.newRate === undefined || body.newRate === "" || Number.isNaN(newRate)) return { error: "Enter the new rate" };
  if (!(newRate > 0)) return { error: "New rate must be more than 0" };
  if (!(newRate < oldRate)) return { error: "New rate must be lower than Old rate" };
  return {
    data: {
      description, name: description, device, brand, modelId, modelIds, section: body.section, oldRate, newRate, price: newRate,
      discount: discountOf(oldRate, newRate), countInStock: stock, status: body.status,
    },
  };
}

// "Show in Module = Yes": body.newModule is the module name. Validation uses the placeholder section "__new";
// the module itself is only created once everything else passed (no empty modules left behind by a failed save).
const NEW = "__new";
const newModuleName = (body) => String(body.newModule || "").trim();
async function sectionsFor(body) {
  const keys = await allSectionKeys();
  if (newModuleName(body)) { body.section = NEW; keys.push(NEW); }
  return keys;
}
async function applyNewModule(body, data) {
  if (data.section !== NEW) return null;
  const mod = await ensureModule(newModuleName(body));
  if (mod && !mod.error) data.section = mod.key;
  return mod;
}

// Side view (optional upload). Returns { side? } with the uploaded { url, publicId }.
async function uploadViews(files, source) {
  const out = {};
  if (files?.sideImage?.[0]) {
    out.side = await uploadImage(files.sideImage[0].buffer);
    out.side.source = source === "generated" ? "generated" : "uploaded";
  }
  return out;
}

// Admin-only fields that public (user side) answers must not include
const PUBLIC_HIDE = "-sku -__v -updatedAt";

const findById = (id) =>Product.findById(id).catch(() => null);

// GET /api/products?section=top|nameVibe|deal|coupleCase|nameCase&limit=<n>&skip=<n>
// Public: hidden products are left out. Without limit / skip the answer is a plain list (as before);
// with either it is { total, products } (newest first).
export const getProducts = async (req, res) => {
  const SECTIONS = await allSectionKeys();
  // only products that belong to one of the sections (old sample documents have none)
  const filter = { hidden: { $ne: true }, status: { $ne: "inactive" }, section: { $in: SECTIONS } };
  if (SECTIONS.includes(req.query.section)) filter.section = req.query.section;
  const { limit, skip } = req.query;
  if (limit === undefined && skip === undefined) {
    return res.json(await Product.find(filter).select(PUBLIC_HIDE).sort({ createdAt: -1 }));
  }
  if (!SECTIONS.includes(req.query.section)) filter.section = { $in: HOME_ALL }; // paged list = home "All Products"
  const lim = Math.min(Math.max(parseInt(limit, 10) || 0, 0), 200); // 0 = no limit
  const off = Math.max(parseInt(skip, 10) || 0, 0);
  const query = Product.find(filter).select(PUBLIC_HIDE).sort({ createdAt: -1 }).skip(off);
  if (lim) query.limit(lim);
  const [total, products] = await Promise.all([Product.countDocuments(filter), query]);
  res.json({ total, products });
};

// GET /api/products/admin/all  (admin: everything, including hidden)
export const getAllProducts = async (req, res) => {
  res.json(await Product.find().sort({ createdAt: -1 }));
};

// GET /api/products/:id
export const getProductById = async (req, res) => {
  const product = await Product.findById(req.params.id).select(PUBLIC_HIDE).catch(() => null);
  if (!product || product.hidden || product.status === "inactive") return res.status(404).json({ message: "Product not found" });
  res.json(product);
};

// POST /api/products  (admin, multipart: description, stock, status, device, section, oldRate, newRate, image)
export const createProduct = async (req, res) => {
  const { error, data } = readFields(req.body, await sectionsFor(req.body));
  if (error) return res.status(400).json({ message: error });
  const file = req.files?.image?.[0];
  if (!file) return res.status(400).json({ message: "Picture is required" });
  const artwork = data.modelIds.length ? await prepareCoverArtwork(file.buffer) : file;
  if (artwork.error) return res.status(400).json({ message: artwork.error });
  const mod = await applyNewModule(req.body, data);
  if (mod?.error) return res.status(400).json({ message: mod.error });
  const image = await uploadImage(artwork.buffer);
  const views = await uploadViews(req.files, req.body.sideSource);
  res.status(201).json(await Product.create({ ...data, image, images: { back: image, ...views } }));
};

// PUT /api/products/:id  (admin; image optional: no file = keep the current picture)
export const updateProduct = async (req, res) => {
  const product = await findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });
  const { error, data } = readFields(req.body, await sectionsFor(req.body));
  if (error) return res.status(400).json({ message: error });
  const file = req.files?.image?.[0];
  const artwork = file && data.modelIds.length ? await prepareCoverArtwork(file.buffer) : file;
  if (artwork?.error) return res.status(400).json({ message: artwork.error });
  const mod = await applyNewModule(req.body, data);
  if (mod?.error) return res.status(400).json({ message: mod.error });
  Object.assign(product, data);
  if (artwork) {
    const old = product.image?.publicId;
    product.image = await uploadImage(artwork.buffer);
    await deleteImage(old);
  }
  // Back = the design picture (old products get it here too); a new Side replaces the old one
  const views = await uploadViews(req.files, req.body.sideSource);
  for (const key of Object.keys(views)) {
    const oldId = product.images?.[key]?.publicId;
    product.set(`images.${key}`, views[key]);
    await deleteImage(oldId);
  }
  product.set("images.back", { url: product.image?.url || "", publicId: product.image?.publicId || "" });
  res.json(await product.save());
};

// PATCH /api/products/:id/visibility  (admin)
export const toggleVisibility = async (req, res) => {
  const product = await findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });
  product.hidden = !product.hidden;
  res.json(await product.save());
};

// DELETE /api/products/:id  (admin)
export const deleteProduct = async (req, res) => {
  const product = await findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });
  await deleteImage(product.image?.publicId);
  await deleteImage(product.images?.side?.publicId);
  await product.deleteOne();
  res.json({ message: "Product deleted" });
};
