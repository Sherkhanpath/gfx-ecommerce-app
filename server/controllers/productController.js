import { createHash } from "node:crypto";
import Product from "../models/Product.js";
import { deleteImage, uploadImage } from "../config/cloudinary.js";
import { prepareCoverArtwork } from "../utils/coverArtwork.js";
import { allSectionKeys, ensureModule } from "../utils/modules.js";
import { brandIdOf, isModelId, modelFullName } from "../utils/devices.js";
import { isTShirtCategory, readTShirtFields } from "../utils/tshirt.js";
import { renderTShirtMockup } from "../utils/tshirtMockup.js";
import { isCoverPilot } from "../utils/coverPilot.js";
import {
  checkCoverPreview, coverPreviewAssetIds, previewCoverResponse,
  publishCoverSelection, readCoverSelection, renderCoverSelection, sameVersion, stageCoverImages,
} from "../utils/coverVariants.js";
import {
  checkCoverReviewKey, checkCurrentCoverTemplates, coverDraftProductId, prepareCoverPreviewBatch,
  readPreviewModelSelection, readReviewedCoverArtwork, renderCoverPreviewBatch, reviewCoverPreviewBatch,
} from "../utils/coverProductPreviews.js";
import { hasPreviewOnlyModels, MODULE_PRODUCT_FILTER, PUBLIC_PRODUCT_FIELDS, publicProduct } from "../utils/publicProducts.js";
import { cleanupDeletedProductImages, isProductId, removeProduct } from "../utils/productDeletion.js";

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

const findById = (id) =>Product.findById(id).catch(() => null);

// POST /api/products/t-shirt/preview (admin, multipart image). Only Save uploads files to storage.
export async function previewTShirt(req, res) {
  const { buffer, error, previewToken, templateVersion } = await renderTShirtMockup(req.file);
  if (error) return res.status(400).json({ message: error });
  res.set("Cache-Control", "no-store").json({
    previewUrl: `data:image/webp;base64,${buffer.toString("base64")}`, previewToken, templateVersion,
  });
}

async function saveTShirt(req, res, product) {
  const { error, data } = readTShirtFields(req.body, await sectionsFor(req.body));
  if (error) return res.status(400).json({ message: error });
  const file = req.files?.image?.[0];
  if (!file && !product?.image?.url) return res.status(400).json({ message: "Picture is required" });
  if (req.files?.sideImage?.length) return res.status(400).json({ message: "Upload a single product image" });
  const preview = file ? await renderTShirtMockup(file) : null;
  if (preview?.error) return res.status(400).json({ message: preview.error });
  if (preview && req.body.previewToken !== preview.previewToken) {
    return res.status(409).json({ message: "Generate and review the T-Shirt preview before saving." });
  }
  data.discount = discountOf(data.oldRate, data.newRate);
  const oldImage = product?.image?.publicId;
  const oldMockup = product?.mockup?.publicId;
  let saved;
  try {
    if (preview) {
      data.image = await uploadImage(file.buffer);
      const mockup = await uploadImage(preview.buffer, "products/tshirt-mockups");
      data.mockup = { ...mockup, templateVersion: preview.templateVersion };
    }
    const mod = await applyNewModule(req.body, data);
    if (mod?.error) {
      await Promise.all([deleteImage(data.image?.publicId), deleteImage(data.mockup?.publicId)]);
      return res.status(400).json({ message: mod.error });
    }
    if (product && preview) {
      product.$where = {
        "image.publicId": oldImage || { $in: [null, ""] },
        "mockup.publicId": oldMockup || { $in: [null, ""] },
      };
    }
    saved = product ? await Object.assign(product, data).save() : await Product.create(data);
  } catch (err) {
    await Promise.all([deleteImage(data.image?.publicId), deleteImage(data.mockup?.publicId)]);
    if (err.name === "DocumentNotFoundError") {
      return res.status(409).json({ message: "The product changed while saving. Review the preview and try again." });
    }
    throw err;
  }
  if (preview) await Promise.all([deleteImage(oldImage), deleteImage(oldMockup)]);
  return res.status(product ? 200 : 201).json(saved);
}

// GET /api/products?section=top|nameVibe|deal|coupleCase|nameCase&limit=<n>&skip=<n>
// Public: hidden products are left out. Without limit / skip the answer is a plain list (as before);
// with either it is { total, products } (newest first).
export const getProducts = async (req, res) => {
  const SECTIONS = await allSectionKeys();
  // only products that belong to one of the sections (old sample documents have none)
  const filter = { hidden: { $ne: true }, status: { $ne: "inactive" }, section: { $in: SECTIONS } };
  const requestedSection = SECTIONS.includes(req.query.section);
  if (requestedSection) Object.assign(filter, MODULE_PRODUCT_FILTER, { section: req.query.section });
  const { limit, skip } = req.query;
  if (limit === undefined && skip === undefined) {
    // The unfiltered catalogue also supplies product lookups for wishlist and cart.
    const products = await Product.find(filter).select(PUBLIC_PRODUCT_FIELDS).sort({ createdAt: -1 });
    return res.json(products.map((product) => publicProduct(product)));
  }
  if (!requestedSection) Object.assign(filter, MODULE_PRODUCT_FILTER, { section: { $in: HOME_ALL } }); // home "All Products"
  const lim = Math.min(Math.max(parseInt(limit, 10) || 0, 0), 200); // 0 = no limit
  const off = Math.max(parseInt(skip, 10) || 0, 0);
  const query = Product.find(filter).select(PUBLIC_PRODUCT_FIELDS).sort({ createdAt: -1 }).skip(off);
  if (lim) query.limit(lim);
  const [total, products] = await Promise.all([Product.countDocuments(filter), query]);
  res.json({ total, products: products.map((product) => publicProduct(product)) });
};

// GET /api/products/admin/all  (admin: everything, including hidden)
export const getAllProducts = async (req, res) => {
  res.json(await Product.find().select("+coverVariantSet").sort({ createdAt: -1 }));
};

// GET /api/products/:id
export const getProductById = async (req, res) => {
  const product = await Product.findById(req.params.id).select(PUBLIC_PRODUCT_FIELDS).catch((error) => {
    if (error.name === "CastError") return null;
    throw new Error("Could not load product", { cause: error });
  });
  if (!product || product.hidden || product.status === "inactive") return res.status(404).json({ message: "Product not found" });
  res.json(publicProduct(product, { detail: true, pilot: isCoverPilot(req.params.id) }));
};

const phoneCoverCategory = "Phone Cover";
const coverError = (status, message) => Object.assign(new Error(message), { status });
const draftProductId = (req) => coverDraftProductId(String(req.user._id), req.body.coverDraftId);

async function findProductWithPreviews(id) {
  return Product.findById(id).select("+coverVariantSet").catch((error) => {
    if (error.name === "CastError") return null;
    throw error;
  });
}

export const previewProductCover = async (req, res) => {
  const id = req.params.id;
  const product = id ? await findProductWithPreviews(id) : null;
  res.set("Cache-Control", "no-store");
  if (product && isCoverPilot(id)) {
    const preview = await renderCoverSelection(product, readCoverSelection(req.body), req.file);
    return res.json(previewCoverResponse(preview));
  }
  if (id && !hasPreviewOnlyModels(product)) return res.status(404).json({ message: "Product not found" });
  const selection = readPreviewModelSelection(req.body);
  const source = await readReviewedCoverArtwork(req.file, product?.coverVariantSet.sourceArtwork);
  const batch = await prepareCoverPreviewBatch({
    selection, source, productId: id || draftProductId(req), updatedAt: product?.updatedAt,
  });
  res.json(await reviewCoverPreviewBatch(batch));
};

function createFingerprint(body, selection, file) {
  const fields = [selection, body.coverPreviewToken, body.description, body.section, body.newModule, body.oldRate, body.newRate, body.stock, body.status];
  if (body.showInModule !== undefined) fields.push(body.showInModule);
  return createHash("sha256").update(JSON.stringify(fields)).update(file.buffer).digest("hex");
}

async function savedCoverDraft(id, fingerprint) {
  const existing = await Product.findById(id).select("+coverVariantSet +coverCreateFingerprint");
  if (existing && existing.coverCreateFingerprint !== fingerprint) {
    throw coverError(409, "This draft was already saved with different values. Reopen the saved product to edit it.");
  }
  return existing;
}

function sendReviewedCover(res, product, status) {
  const { coverCreateFingerprint, ...details } = product.toObject();
  return res.status(status).json(details);
}

async function saveReviewedCover(req, res, product) {
  const selection = readPreviewModelSelection(req.body);
  const showInModule = req.body.showInModule;
  if (showInModule !== undefined && !["true", "false", true, false].includes(showInModule)) {
    throw coverError(400, "Show in Module must be true or false.");
  }
  const file = req.files?.image?.[0];
  if (req.files?.sideImage?.length) throw coverError(400, "Side previews come from the model's side template.");
  if (!product && !file) throw coverError(400, "Upload the print design.");
  const productId = product?.id || draftProductId(req);
  const fingerprint = product ? undefined : createFingerprint(req.body, selection, file);
  if (!product) {
    const saved = await savedCoverDraft(productId, fingerprint);
    if (saved) return sendReviewedCover(res, saved, 200);
  }

  // Only the primary device is assigned to listings. Preview models live inside the variant set.
  const sections = await sectionsFor(req.body);
  const { error, data } = readFields({ ...req.body, modelIds: [selection.primaryModelId] }, sections);
  if (error) throw coverError(400, error);
  if (showInModule !== undefined) data.showInModule = showInModule === true || showInModule === "true";

  if (product && !req.body.coverPreviewToken) {
    const published = product.coverVariantSet;
    const sameModels = selection.primaryModelId === published.primaryModelId
      && selection.previewModelIds.length === published.previewModelIds.length
      && selection.previewModelIds.every((id, i) => id === published.previewModelIds[i]);
    const hasPublishedBack = published.variants.some((variant) => variant.modelId === selection.primaryModelId && variant.main?.url);
    if (file || !sameModels || !hasPublishedBack) {
      throw coverError(409, "Generate and review previews before saving changes to the cover.");
    }
    const mod = await applyNewModule(req.body, data);
    if (mod?.error) throw coverError(400, mod.error);
    const saved = await Product.findOneAndUpdate(
      { _id: product._id, ...sameVersion(product) },
      { $set: data }, { new: true, runValidators: true }
    ).select("+coverVariantSet");
    if (!saved) throw coverError(409, "The product changed while saving. Reopen it and try again.");
    return sendReviewedCover(res, saved, 200);
  }

  const source = await readReviewedCoverArtwork(file, product?.coverVariantSet.sourceArtwork);
  const batch = await prepareCoverPreviewBatch({ selection, source, productId, updatedAt: product?.updatedAt });
  checkCoverReviewKey(batch, req.body.coverPreviewToken);

  const images = stageCoverImages();
  let writing = false;
  let sourceArtwork;
  let saved;
  try {
    sourceArtwork = file ? await images.storeArtwork(source) : product.coverVariantSet.sourceArtwork;
    const result = await renderCoverPreviewBatch(batch, images.storePreview);
    checkCoverPreview(result, req.body.coverPreviewToken);
    const mod = await applyNewModule(req.body, data);
    if (mod?.error) throw coverError(400, mod.error);
    await checkCurrentCoverTemplates(batch);
    const primary = result.previews[0];
    const changes = {
      ...data, category: phoneCoverCategory, image: sourceArtwork,
      images: { back: sourceArtwork, side: primary.side ? { ...primary.side, source: "generated" } : null },
      coverVariantSet: { ...selection, sourceArtwork, variants: result.previews },
    };
    writing = true;
    if (product) {
      saved = await Product.findOneAndUpdate(
        { _id: product._id, "coverVariantSet.variants.0.main.publicId": product.coverVariantSet.variants[0].main.publicId, ...sameVersion(product) },
        { $set: changes }, { new: true, runValidators: true }
      ).select("+coverVariantSet");
      if (!saved) {
        writing = false;
        throw coverError(409, "The product changed while saving. Reload it and review the previews again.");
      }
    } else {
      saved = await Product.create({ ...changes, _id: productId, coverCreateFingerprint: fingerprint });
    }
  } catch (error) {
    const knownFailure = !writing || error.code === 11000 || error.name === "ValidationError";
    if (writing && !product) {
      const existing = await Product.findById(productId).select("+coverVariantSet +coverCreateFingerprint");
      if (existing?.coverVariantSet?.sourceArtwork.publicId !== sourceArtwork.publicId && (existing || knownFailure)) await images.cleanup();
      if (existing?.coverCreateFingerprint === fingerprint) return sendReviewedCover(res, existing, 200);
      if (existing) throw coverError(409, "This draft was already saved with different values. Reopen the saved product to edit it.");
    } else if (knownFailure) {
      await images.cleanup();
    }
    // Keep staged assets when the database may have committed the write without acknowledging it.
    throw error;
  }
  if (product) {
    const replaced = coverPreviewAssetIds(product);
    if (file) replaced.push(product.coverVariantSet.sourceArtwork.publicId);
    await Promise.all(replaced.map(deleteImage));
  }
  return sendReviewedCover(res, saved, product ? 200 : 201);
}

async function saveCoverPilot(req, res, product) {
  const selection = readCoverSelection(req.body);
  const sections = await sectionsFor(req.body);
  const { error, data } = readFields({ ...req.body, ...selection }, sections);
  if (error) return res.status(400).json({ message: error });
  if (req.files?.sideImage?.length) return res.status(400).json({ message: "Side previews come from the saved side template" });
  const file = req.files?.image?.[0];
  const result = await renderCoverSelection(product, selection, file);
  checkCoverPreview(result, req.body.coverPreviewToken);
  const mod = await applyNewModule(req.body, data);
  if (mod?.error) return res.status(400).json({ message: mod.error });
  const saved = await publishCoverSelection(product, result, file, data);
  res.json(saved);
}

// POST /api/products  (admin, multipart: description, stock, status, device, section, oldRate, newRate, image)
export const createProduct = async (req, res) => {
  if (isTShirtCategory(req.body.category)) return saveTShirt(req, res);
  if (req.body.category === phoneCoverCategory || req.body.coverDraftId || req.body.primaryModelId || req.body.coverPreviewToken) {
    return saveReviewedCover(req, res);
  }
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
  const pilot = isCoverPilot(req.params.id);
  const product = await findProductWithPreviews(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });
  if (isTShirtCategory(product.category)) return saveTShirt(req, res, product);
  if (isTShirtCategory(req.body.category)) return res.status(400).json({ message: "Product category cannot be changed" });
  if (pilot) return saveCoverPilot(req, res, product);
  if (hasPreviewOnlyModels(product)) return saveReviewedCover(req, res, product);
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
  const { id } = req.params;
  const product = isProductId(id) ? await removeProduct(id) : null;
  if (!product) return res.status(404).json({ message: "Product not found" });
  await cleanupDeletedProductImages([product]);
  res.json({ message: "Product deleted" });
};

// DELETE /api/products/admin/bulk  (admin, JSON { ids })
export const deleteProducts = async (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids) || !ids.length) return res.status(400).json({ message: "Select at least one product" });
  if (!ids.every(isProductId)) return res.status(400).json({ message: "Every product ID must be a valid ObjectId" });

  const selected = [...new Set(ids.map((id) => id.toLowerCase()))];
  const deletedIds = [];
  const failed = [];
  const removed = [];
  const batchSize = 25;
  for (let offset = 0; offset < selected.length; offset += batchSize) {
    const batch = selected.slice(offset, offset + batchSize);
    const results = await Promise.allSettled(batch.map(async (id) => removeProduct(id)));
    results.forEach((result, index) => {
      const id = batch[index];
      if (result.status === "fulfilled" && result.value) {
        deletedIds.push(id);
        removed.push(result.value);
      } else if (result.status === "fulfilled") {
        failed.push({ id, reason: "Product not found" });
      } else {
        console.error(`Could not delete product ${id}`, result.reason);
        failed.push({ id, reason: "Database could not delete this product" });
      }
    });
  }

  const assetCleanupIncomplete = !await cleanupDeletedProductImages(removed);
  res.json({ deletedCount: deletedIds.length, deletedIds, failed, assetCleanupIncomplete });
};
