import { createHash } from "node:crypto";
import { deleteImage, uploadImage } from "../config/cloudinary.js";
import ModelTemplate from "../models/ModelTemplate.js";
import SideTemplate from "../models/SideTemplate.js";
import Product from "../models/Product.js";
import { downloadCoverAsset } from "./coverAssets.js";
import { COVER_PILOT_PRIMARY } from "./coverPilot.js";
import { prepareCoverTemplate, renderCoverMain, renderCoverSide } from "./coverTemplateRenderer.js";
import { brandIdOf, DEVICES, isModelId, modelFullName } from "./devices.js";
import { sniffType } from "./imageCheck.js";

const previewFolder = "products/cover-variants";
export const artworkFolder = "products/cover-variant-artwork";
const fail = (status, message) => Object.assign(new Error(message), { status });
const asset = ({ url, publicId } = {}) => ({ url, publicId });
export const sameVersion = (doc) => doc.updatedAt ? { updatedAt: doc.updatedAt } : { updatedAt: { $exists: false } };

export async function approveCoverTemplate(modelId) {
  const current = await ModelTemplate.findOne({ modelId }).select("template updatedAt");
  if (!current?.template?.url) throw fail(404, "Template missing");
  let approval;
  try {
    approval = await prepareCoverTemplate(await downloadCoverAsset(current.template.url));
  } catch (error) {
    throw fail(422, `${modelFullName(modelId)}: ${error.message}`);
  }
  const result = await ModelTemplate.updateOne(
    { _id: current._id, "template.url": current.template.url, ...sameVersion(current) },
    { $set: { coverApproval: approval } },
    { runValidators: true }
  );
  if (!result.matchedCount) throw fail(409, "The template changed. Review and approve the current template.");
  return { modelId, templateVersion: approval.version };
}

export function readCoverSelection(body) {
  let modelIds;
  try {
    modelIds = typeof body.modelIds === "string" ? JSON.parse(body.modelIds) : body.modelIds;
  } catch {
    throw fail(400, "Select valid supported models");
  }
  if (!Array.isArray(modelIds) || !modelIds.length || modelIds.some((id) => !isModelId(id))) {
    throw fail(400, "Select valid supported models");
  }
  const primaryModelId = body.primaryModelId || COVER_PILOT_PRIMARY;
  if (!modelIds.includes(primaryModelId)) throw fail(400, "Select a primary model from the supported models");
  return { primaryModelId, modelIds: [...new Set([primaryModelId, ...modelIds])] };
}

export const sideKind = (modelId) => {
  const brand = brandIdOf(modelId);
  return brand === "samsung" || brand === "apple" ? brand : "generic";
};

export async function renderCoverSelection(product, selection, file) {
  const { primaryModelId, modelIds } = selection;
  const [templates, sides] = await Promise.all([
    ModelTemplate.find({ modelId: { $in: modelIds } }).select("+coverApproval"),
    SideTemplate.find({ kind: { $in: [...new Set(["generic", ...modelIds.map(sideKind)])] } }),
  ]);
  const approvals = new Map(templates.map(({ modelId, coverApproval }) => [modelId, coverApproval]));
  const sideTemplates = new Map(sides.map(({ kind, template }) => [kind, template]));
  const stored = product.coverVariantSet;
  const sourceArtwork = asset(stored?.sourceArtwork ?? product.image);
  const missing = new Map(modelIds.filter((id) => !approvals.get(id)?.version).map((id) => [id, "Template missing"]));
  let source;
  if (missing.size < modelIds.length) {
    try {
      source = file?.buffer ?? await downloadCoverAsset(sourceArtwork.url);
      if (!sniffType(source)) throw new Error("Use a JPG, PNG or WebP image");
    } catch (error) {
      throw fail(422, `Could not read the saved artwork: ${error.message}`);
    }
  }
  const previewToken = createHash("sha256").update("cover-variants-v1")
    .update(JSON.stringify([product.id, product.updatedAt, selection]));
  if (source) previewToken.update(source);
  const getSide = new Map();
  const previews = [];

  for (const modelId of modelIds) {
    const approval = approvals.get(modelId);
    if (missing.has(modelId)) {
      previews.push({ modelId, error: missing.get(modelId) });
      continue;
    }
    try {
      const rendered = await renderCoverMain(source, approval);
      const row = { modelId, templateVersion: approval.version, main: rendered.main };
      const side = sideTemplates.get(sideKind(modelId)) || sideTemplates.get("generic");
      if (side?.url) {
        if (!getSide.has(side.url)) getSide.set(side.url, downloadCoverAsset(side.url));
        const sidePixels = await getSide.get(side.url);
        row.side = await renderCoverSide(sidePixels, rendered);
        row.sideVersion = createHash("sha256").update(sidePixels).digest("hex");
      } else if (!file) {
        // Carry forward the existing S25 side only with the original artwork it was made for.
        const legacy = stored?.variants.find((v) => v.modelId === modelId && v.sideVersion === "legacy");
        const sameLegacyModel = !stored && modelId === (product.modelId || COVER_PILOT_PRIMARY);
        const existing = legacy?.side || (sameLegacyModel ? product.images?.side : null);
        if (existing?.url) {
          row.savedSide = asset(existing);
          row.sideVersion = "legacy";
        }
      }
      previewToken.update(JSON.stringify([modelId, row.templateVersion, row.sideVersion, row.savedSide?.url]));
      previews.push(row);
    } catch (error) {
      previews.push({ modelId, error: error.message || "Preview could not be rendered" });
    }
  }
  return {
    primaryModelId, modelIds, sourceArtwork, previews,
    previewToken: previews.every((p) => p.main) ? previewToken.digest("hex") : null,
  };
}

export function previewCoverResponse(result) {
  return {
    primaryModelId: result.primaryModelId,
    previewToken: result.previewToken,
    previews: result.previews.map((p) => p.error ? { modelId: p.modelId, error: p.error, templateVersion: p.templateVersion, sideTemplateUrl: p.sideTemplateUrl } : {
      modelId: p.modelId,
      templateVersion: p.templateVersion,
      mainUrl: coverImageDataUrl(p.main, p.previewFormat),
      sideUrl: coverImageDataUrl(p.side, p.previewFormat) || p.savedSide?.url,
      sideTemplateUrl: p.sideTemplateUrl,
      sideError: p.sideError,
    }),
  };
}

export const coverImageDataUrl = (buffer, format = "png") => buffer && `data:image/${format};base64,${buffer.toString("base64")}`;

export function checkCoverPreview(result, token) {
  const failed = result.previews.find((p) => p.error);
  if (failed) throw fail(422, `${modelFullName(failed.modelId)}: ${failed.error}`);
  if (!result.previewToken || result.previewToken !== token) {
    throw fail(409, "The artwork or templates changed. Generate and review the previews again.");
  }
}

export function stageCoverImages() {
  const staged = [];
  const store = async (buffer, folder) => {
    const saved = await uploadImage(buffer, folder);
    staged.push(saved.publicId);
    return saved;
  };
  return {
    async storeArtwork(buffer) {
      try {
        return await store(buffer, artworkFolder);
      } catch {
        throw fail(502, "Could not save the source artwork");
      }
    },
    async storePreview(item) {
      try {
        const main = await store(item.main, previewFolder);
        const side = item.side ? await store(item.side, previewFolder) : item.savedSide;
        return { modelId: item.modelId, templateVersion: item.templateVersion, main, side, sideVersion: item.sideVersion };
      } catch {
        throw fail(502, `${modelFullName(item.modelId)}: Could not save the preview images`);
      }
    },
    cleanup: () => Promise.all(staged.map(deleteImage)),
  };
}

export async function publishCoverSelection(product, result, file, data = {}) {
  const images = stageCoverImages();
  let writing = false;
  try {
    const sourceArtwork = file ? await images.storeArtwork(file.buffer) : result.sourceArtwork;
    const variants = [];
    for (const item of result.previews) variants.push(await images.storePreview(item));
    const primary = variants.find((variant) => variant.modelId === result.primaryModelId);
    writing = true;
    const saved = await Product.findOneAndUpdate(
      { _id: product._id, ...sameVersion(product) },
      { $set: {
        ...data,
        modelId: result.primaryModelId,
        modelIds: result.modelIds,
        image: sourceArtwork,
        "images.back": sourceArtwork,
        "images.side": primary.side ? { ...primary.side, source: "generated" } : null,
        coverVariantSet: { primaryModelId: result.primaryModelId, sourceArtwork, variants },
      } },
      { new: true, runValidators: true }
    ).select("+coverVariantSet");
    if (!saved) {
      writing = false;
      throw fail(409, "The product changed while saving. Reload it and review the previews again.");
    }
    const keep = new Set(variants.flatMap((v) => [v.main.publicId, v.side?.publicId]));
    const obsolete = coverPreviewAssetIds(product).filter((id) => !keep.has(id));
    if (file && result.sourceArtwork.publicId?.startsWith(`${artworkFolder}/`)) obsolete.push(result.sourceArtwork.publicId);
    await Promise.all(obsolete.map(deleteImage));
    return saved;
  } catch (error) {
    // When the database acknowledgement is uncertain, leave staged URLs available to a committed write.
    if (!writing) await images.cleanup();
    throw error;
  }
}

export function coverPreviewAssetIds(product) {
  return [...new Set((product.coverVariantSet?.variants || [])
    .flatMap((v) => [v.main?.publicId, v.side?.publicId])
    .filter((id) => id?.startsWith(`${previewFolder}/`)))];
}

export function publicCoverVariants(product) {
  const stored = product.coverVariantSet;
  const primaryModelId = stored?.primaryModelId || product.modelId || product.modelIds?.[0] || COVER_PILOT_PRIMARY;
  const publishedModels = Array.isArray(stored?.previewModelIds) ? new Set([primaryModelId, ...stored.previewModelIds]) : null;
  const coverVariants = (stored?.variants || []).filter((v) =>
    v.main?.url && (!publishedModels || (publishedModels.has(v.modelId) && isModelId(v.modelId)))
  ).map((variant) => {
    const brand = DEVICES.brands.find((b) => b.id === brandIdOf(variant.modelId));
    return {
      modelId: variant.modelId, brandId: brand?.id, brandName: brand?.name,
      modelName: brand?.models.find((m) => m.id === variant.modelId)?.name || variant.modelId,
      templateVersion: variant.templateVersion, mainUrl: variant.main.url, sideUrl: variant.side?.url,
    };
  });
  return { primaryModelId, coverVariants };
}
