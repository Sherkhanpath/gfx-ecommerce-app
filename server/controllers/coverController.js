import mongoose from "mongoose";
import Cover from "../models/Cover.js";
import { deleteImage, uploadImage } from "../config/cloudinary.js";
import { isModelId } from "../utils/devices.js";

const FOLDER = "ecommerce/covers";

const fail = (status, message) => Object.assign(new Error(message), { status });

// Discount % = ((old - new) / old) x 100, whole number
const discountOf = (oldRate, newRate) => Math.round(((oldRate - newRate) / oldRate) * 100);

// Finds a cover by id: 400 for a bad id, 404 when it does not exist
async function findCover(id) {
  if (!mongoose.isValidObjectId(id)) throw fail(400, "Invalid cover id");
  const cover = await Cover.findById(id);
  if (!cover) throw fail(404, "Cover not found");
  return cover;
}

// "models" arrives as a JSON list or a comma separated string (multipart form)
function readModels(raw) {
  let list = raw;
  if (typeof raw === "string") {
    try {
      list = JSON.parse(raw);
    } catch {
      list = raw.split(",");
    }
  }
  return [...new Set((Array.isArray(list) ? list : []).map((m) => String(m).trim()).filter(Boolean))];
}

// Validates the text fields; throws 400 with a clear message
function readFields(body) {
  const name = String(body.name || "").trim();
  const oldRate = Number(body.oldRate);
  const newRate = Number(body.newRate);
  const models = readModels(body.models);
  if (!name) throw fail(400, "Cover name is required");
  if (!(oldRate > 0)) throw fail(400, "Old rate must be more than 0");
  if (body.newRate === "" || body.newRate == null || !(newRate >= 0)) throw fail(400, "Enter the new rate");
  if (!(newRate < oldRate)) throw fail(400, "New rate must be lower than Old rate");
  if (!models.length) throw fail(400, "Choose at least one model");
  if (models.some((m) => !isModelId(m))) throw fail(400, "Unknown model id");
  return { name, oldRate, newRate, models, discount: discountOf(oldRate, newRate) };
}

// POST /api/covers  multipart: image, name, oldRate, newRate, models  (admin)
export const createCover = async (req, res) => {
  const data = readFields(req.body);
  if (!req.file) throw fail(400, "Cover image is required");
  const image = await uploadImage(req.file.buffer, FOLDER);
  res.status(201).json(await Cover.create({ ...data, image }));
};

// PUT /api/covers/:id  (admin; image optional: no file keeps the current one)
export const updateCover = async (req, res) => {
  const cover = await findCover(req.params.id);
  Object.assign(cover, readFields(req.body));
  if (req.file) {
    const old = cover.image?.publicId;
    cover.image = await uploadImage(req.file.buffer, FOLDER);
    await deleteImage(old);
  }
  res.json(await cover.save());
};

// DELETE /api/covers/:id  (admin) also deletes the Cloudinary image
export const deleteCover = async (req, res) => {
  const cover = await findCover(req.params.id);
  await deleteImage(cover.image?.publicId);
  await cover.deleteOne();
  res.json({ message: "Cover deleted" });
};

// PATCH /api/covers/:id/visibility  (admin)
export const toggleVisibility = async (req, res) => {
  const cover = await findCover(req.params.id);
  cover.visible = !cover.visible;
  res.json(await cover.save());
};

// GET /api/covers/admin?model=<id>  (admin) every cover, newest first, optionally for one model
export const getAdminCovers = async (req, res) => {
  const filter = {};
  if (req.query.model) {
    if (!isModelId(req.query.model)) throw fail(400, "Unknown model id");
    filter.models = req.query.model;
  }
  res.json(await Cover.find(filter).sort({ createdAt: -1 }));
};
