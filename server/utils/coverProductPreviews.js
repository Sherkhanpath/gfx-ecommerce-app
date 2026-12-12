import { createHash, createHmac } from "node:crypto";
import sharp from "sharp";
import ModelTemplate from "../models/ModelTemplate.js";
import SideTemplate from "../models/SideTemplate.js";
import { coverArtworkProblem } from "./coverArtwork.js";
import { downloadCoverAsset } from "./coverAssets.js";
import { renderCoverMain, renderCoverSide } from "./coverTemplateRenderer.js";
import { checkCoverPreview, previewCoverResponse, sideKind } from "./coverVariants.js";
import { brandIdOf, isModelId } from "./devices.js";

const fail = (status, message) => Object.assign(new Error(message), { status });
const digest = (data) => createHash("sha256").update(data).digest("hex");
const stale = () => fail(409, "The artwork, models, or templates changed. Generate and review the previews again.");

export function coverDraftProductId(adminId, draftId) {
  if (typeof draftId !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(draftId)) {
    throw fail(400, "Start a new product draft before generating previews.");
  }
  // Use MongoDB's unique _id to make the final create safe across concurrent requests and retries.
  return digest(JSON.stringify(["cover-draft-v1", adminId, draftId.toLowerCase()])).slice(0, 24);
}

export function readPreviewModelSelection(body) {
  const { primaryModelId } = body;
  if (typeof primaryModelId !== "string" || !isModelId(primaryModelId) || body.primaryDeviceId !== brandIdOf(primaryModelId)) {
    throw fail(400, "Select a primary device and one of its models.");
  }
  let previewModelIds = body.previewModelIds ?? [];
  try {
    if (typeof previewModelIds === "string") previewModelIds = JSON.parse(previewModelIds);
  } catch {
    throw fail(400, "Select valid preview models.");
  }
  if (!Array.isArray(previewModelIds) || previewModelIds.some((id) => typeof id !== "string" || !isModelId(id))) {
    throw fail(400, "Select valid preview models.");
  }
  if (previewModelIds.includes(primaryModelId)) throw fail(400, "The primary model cannot also be a preview model.");
  return { primaryModelId, previewModelIds: [...new Set(previewModelIds)] };
}

async function templateState({ primaryModelId, previewModelIds }) {
  const ids = [primaryModelId, ...previewModelIds];
  // Read only version metadata up front. Load each approved frame when its row is rendered.
  const [templates, sides] = await Promise.all([
    ModelTemplate.collection.find(
      { modelId: { $in: ids } },
      { projection: { modelId: 1, "coverApproval.version": 1 } }
    ).toArray(),
    SideTemplate.find({ kind: { $in: [...new Set(["generic", ...ids.map(sideKind)])] } }, "kind template"),
  ]);
  const versions = new Map(templates.map((t) => [t.modelId, t.coverApproval?.version]));
  const sideUrls = new Map(sides.map(({ kind, template }) => [kind, template?.url]));
  return ids.map((modelId) => ({
    modelId,
    templateVersion: versions.get(modelId) || "",
    sideTemplateUrl: sideUrls.get(sideKind(modelId)) || sideUrls.get("generic") || "",
  }));
}

export async function readReviewedCoverArtwork(file, sourceArtwork) {
  if (!file && !sourceArtwork?.url) throw fail(400, "Upload the print design.");
  let source;
  try {
    source = file?.buffer ?? await downloadCoverAsset(sourceArtwork.url);
  } catch (error) {
    throw fail(422, `Could not read the saved artwork: ${error.message}`);
  }
  const problem = await coverArtworkProblem(source);
  if (problem) throw fail(422, problem);
  return source;
}

export async function prepareCoverPreviewBatch({ selection, source, productId, updatedAt }) {
  const templates = await templateState(selection);
  const signature = JSON.stringify(templates);
  const reviewKey = digest(JSON.stringify(["cover-product-preview-v1", productId, updatedAt, signature, digest(source)]));
  return { selection, source, templates, signature, reviewKey };
}

export async function checkCurrentCoverTemplates(batch) {
  if (JSON.stringify(await templateState(batch.selection)) !== batch.signature) throw stale();
}

export function checkCoverReviewKey(batch, token) {
  const missing = batch.templates.filter((row) => !row.templateVersion);
  if (missing.length) checkCoverPreview({ previews: missing.map((row) => ({ ...row, error: "No approved back template" })) }, token);
  if (typeof token !== "string" || !token.startsWith(`${batch.reviewKey}.`)) throw stale();
}

export async function renderCoverPreviewBatch(batch, output) {
  const previews = [];
  const sideImages = new Map();
  const sideVersions = [];
  for (const template of batch.templates) {
    const { modelId, templateVersion, sideTemplateUrl } = template;
    if (!templateVersion) {
      previews.push({ ...template, error: "No approved back template" });
      continue;
    }
    let rendered;
    try {
      const doc = await ModelTemplate.findOne({ modelId, "coverApproval.version": templateVersion }).select("+coverApproval");
      if (!doc?.coverApproval) throw new Error("The approved back template changed. Generate the preview again.");
      rendered = await renderCoverMain(batch.source, doc.coverApproval);
    } catch (error) {
      previews.push({ ...template, error: error.message || "Could not render the back preview" });
      continue;
    }
    const row = { ...template, main: rendered.main };
    if (sideTemplateUrl) {
      try {
        if (!sideImages.has(sideTemplateUrl)) sideImages.set(sideTemplateUrl, downloadCoverAsset(sideTemplateUrl));
        const side = await sideImages.get(sideTemplateUrl);
        row.side = await renderCoverSide(side, rendered);
        row.sideVersion = digest(side);
      } catch (error) {
        row.sideError = `Side preview unavailable: ${error.message}`;
      }
    }
    sideVersions.push(row.sideVersion ?? null);
    previews.push(await output(row));
  }
  const signature = previews.every((row) => !row.error) && createHmac("sha256", process.env.JWT_SECRET)
    .update(JSON.stringify([batch.reviewKey, sideVersions])).digest("hex");
  return { primaryModelId: batch.selection.primaryModelId, previews, previewToken: signature ? `${batch.reviewKey}.${signature}` : null };
}

export async function reviewCoverPreviewBatch(batch) {
  const thumbnail = (buffer) => sharp(buffer).resize({ width: 350, height: 700, fit: "inside", withoutEnlargement: true }).webp().toBuffer();
  const result = await renderCoverPreviewBatch(batch, async (row) => {
    if (row.modelId === batch.selection.primaryModelId) return row;
    return {
      ...row,
      main: await thumbnail(row.main),
      side: row.side ? await thumbnail(row.side) : undefined,
      previewFormat: "webp",
    };
  });
  return previewCoverResponse(result);
}
