import sharp from "sharp";
import Cover from "../models/Cover.js";
import Product from "../models/Product.js";
import ModelTemplate from "../models/ModelTemplate.js";
import SideTemplate from "../models/SideTemplate.js";
import { deleteImage, uploadImage } from "../config/cloudinary.js";
import { DEVICES, isModelId } from "../utils/devices.js";
import { approveCoverTemplate } from "../utils/coverVariants.js";

const FOLDER = "ecommerce/templates";
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 20;

const fail = (status, message) => Object.assign(new Error(message), { status });
const checkModel = (id) => {
  if (!isModelId(id)) throw fail(400, "Unknown model id");
};

// { modelId: number of covers + products added for that model } (optionally only the visible ones)
async function coverCounts(onlyVisible) {
  const [rows, prodRows] = await Promise.all([
    Cover.aggregate([
      { $match: onlyVisible ? { visible: true } : {} },
      { $unwind: "$models" },
      { $group: { _id: "$models", n: { $sum: 1 } } },
    ]),
    // A product holds a list of models (older products: the single modelId); count it once per model
    Product.aggregate([
      { $match: onlyVisible ? { hidden: { $ne: true }, status: { $ne: "inactive" } } : {} },
      {
        $project: {
          all: {
            $setUnion: [
              { $ifNull: ["$modelIds", []] },
              { $cond: [{ $in: [{ $ifNull: ["$modelId", ""] }, [""]] }, [], ["$modelId"]] },
            ],
          },
        },
      },
      { $unwind: "$all" },
      { $group: { _id: "$all", n: { $sum: 1 } } },
    ]),
  ]);
  const out = {};
  for (const r of [...rows, ...prodRows]) out[r._id] = (out[r._id] || 0) + r.n;
  return out;
}

// GET /api/device/models  (public) the device list with hasTemplate and coverCount (visible covers) per model.
// Two queries in total (one grouped count, one template list), not one per model.
export const getModels = async (req, res) => {
  const [templates, counts] = await Promise.all([ModelTemplate.find({}, "modelId template"), coverCounts(true)]);
  const withTemplate = new Set(templates.filter((t) => t.template?.url).map((t) => t.modelId));
  res.json({
    brands: DEVICES.brands.map((b) => ({
      id: b.id,
      name: b.name,
      models: b.models.map((m) => ({ ...m, hasTemplate: withTemplate.has(m.id), coverCount: counts[m.id] || 0 })),
    })),
  });
};

// GET /api/device/:modelId?limit=10  (public)
// Visible covers (random order) and visible products added for exactly this model, max 20 together:
// { total, template, covers, products }
export const getPublic = async (req, res) => {
  const { modelId } = req.params;
  checkModel(modelId);
  const asked = parseInt(req.query.limit, 10);
  const limit = Math.min(asked > 0 ? asked : DEFAULT_LIMIT, MAX_LIMIT);
  const match = { visible: true, models: modelId };
  const pMatch = { $or: [{ modelIds: modelId }, { modelId }], hidden: { $ne: true }, status: { $ne: "inactive" } }; // one product can hold many models
  const [count, pCount, products, tpl] = await Promise.all([
    Cover.countDocuments(match),
    Product.countDocuments(pMatch),
    Product.find(pMatch).select("-sku -__v -updatedAt").sort({ createdAt: -1 }).limit(limit), // products first, newest first
    ModelTemplate.findOne({ modelId }),
  ]);
  const room = limit - products.length;
  const covers = room > 0
    ? await Cover.aggregate([
        { $match: match },
        { $sample: { size: room } },
        { $project: { name: 1, image: 1, newRate: 1, oldRate: 1, discount: 1 } },
      ])
    : [];
  res.json({ total: count + pCount, template: tpl?.template?.url || null, covers, products });
};

// GET /api/device/admin  (admin) -> { templates: { modelId: url }, sideTemplates: { apple, samsung, generic: url }, counts: { modelId: cover count } }
export const getAdmin = async (req, res) => {
  const [templates, sides, counts, approved] = await Promise.all([
    ModelTemplate.find({}, "modelId template"), SideTemplate.find({}, "kind template"), coverCounts(false),
    ModelTemplate.collection.find({ "coverApproval.version": { $exists: true } }, { projection: { modelId: 1, "coverApproval.version": 1 } }).toArray(),
  ]);
  res.json({
    templates: Object.fromEntries(templates.map((t) => [t.modelId, t.template?.url || ""])),
    sideTemplates: Object.fromEntries(sides.map((t) => [t.kind, t.template?.url || ""])),
    approvedTemplates: Object.fromEntries(approved.map((t) => [t.modelId, t.coverApproval.version])),
    counts,
  });
};

const SIDE_KINDS = ["apple", "samsung", "generic"];
const checkKind = (kind) => {
  if (!SIDE_KINDS.includes(kind)) throw fail(400, "Side template kind must be apple, samsung or generic");
};

// PUT /api/device/side-template/:kind  multipart "template" (admin): the real side-view picture used to build every Side of that brand
export const setSideTemplate = async (req, res) => {
  const { kind } = req.params;
  checkKind(kind);
  if (!req.file) throw fail(400, "Template file is required");
  try {
    await sharp(req.file.buffer).metadata();
  } catch {
    throw fail(400, "Could not read the template image");
  }
  let template;
  try {
    template = await uploadImage(req.file.buffer, FOLDER);
  } catch {
    throw fail(502, "Could not save the template image, please try again");
  }
  const old = await SideTemplate.findOneAndUpdate({ kind }, { template }, { upsert: true, new: false });
  await deleteImage(old?.template?.publicId);
  res.json({ kind, template: template.url });
};

// DELETE /api/device/side-template/:kind  (admin)
export const removeSideTemplate = async (req, res) => {
  const { kind } = req.params;
  checkKind(kind);
  const doc = await SideTemplate.findOneAndDelete({ kind });
  if (!doc) throw fail(404, "Template not found");
  await deleteImage(doc.template?.publicId);
  res.json({ message: "Template removed" });
};

// PUT /api/device/template/:modelId  multipart "template" (admin): replaces the old file
export const setTemplate = async (req, res) => {
  const { modelId } = req.params;
  checkModel(modelId);
  if (!req.file) throw fail(400, "Template file is required");
  // A phone-case template is tall (about 1:2): reject unreadable files and wrong shapes before touching the saved one
  let meta;
  try {
    meta = await sharp(req.file.buffer).metadata();
  } catch {
    throw fail(400, "Could not read the template image");
  }
  const ratio = meta.width / meta.height;
  if (!meta.width || !meta.height || ratio < 0.4 || ratio > 0.6) {
    throw fail(400, `Template is ${meta.width} x ${meta.height}. Use a tall phone-case PNG at about 1:2 (for example 1000 x 2000 px)`);
  }
  let template;
  try {
    template = await uploadImage(req.file.buffer, FOLDER);
  } catch {
    throw fail(502, "Could not save the template image, please try again");
  }
  const old = await ModelTemplate.findOneAndUpdate(
    { modelId }, { $set: { template }, $unset: { coverApproval: "" } }, { upsert: true, new: false }
  );
  await deleteImage(old?.template?.publicId);
  res.json({ modelId, template: template.url });
};

export const approveTemplate = async (req, res) => {
  const { modelId } = req.params;
  checkModel(modelId);
  res.json(await approveCoverTemplate(modelId));
};

// DELETE /api/device/template/:modelId  (admin)
export const removeTemplate = async (req, res) => {
  const { modelId } = req.params;
  checkModel(modelId);
  const doc = await ModelTemplate.findOneAndDelete({ modelId });
  if (!doc) throw fail(404, "Template not found");
  await deleteImage(doc.template?.publicId);
  res.json({ message: "Template removed" });
};
