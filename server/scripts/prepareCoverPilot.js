import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Product from "../models/Product.js";
import ModelTemplate from "../models/ModelTemplate.js";
import { COVER_PILOT_ID, COVER_PILOT_PRIMARY } from "../utils/coverPilot.js";
import { approveCoverTemplate, checkCoverPreview, publishCoverSelection, renderCoverSelection } from "../utils/coverVariants.js";

await connectDB();
try {
  const product = await Product.findById(COVER_PILOT_ID).select("+coverVariantSet");
  if (!product) throw new Error("Samsung cover pilot product was not found");
  if (product.coverVariantSet?.variants.length) {
    console.log("The pilot already has published previews");
  } else {
    const modelIds = [...new Set([COVER_PILOT_PRIMARY, ...(product.modelIds || [])])];
    const primary = await ModelTemplate.findOne({ modelId: COVER_PILOT_PRIMARY }).select("+coverApproval");
    if (!primary?.coverApproval?.version) await approveCoverTemplate(COVER_PILOT_PRIMARY);
    const preview = await renderCoverSelection(product, { primaryModelId: COVER_PILOT_PRIMARY, modelIds });
    checkCoverPreview(preview, preview.previewToken);
    const saved = await publishCoverSelection(product, preview);
    console.log(`Published the existing artwork for ${saved.coverVariantSet.variants.length} model(s)`);
  }
} finally {
  await mongoose.disconnect();
}
