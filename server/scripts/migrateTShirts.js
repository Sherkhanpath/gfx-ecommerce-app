import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import { deleteImage, uploadImage } from "../config/cloudinary.js";
import Product from "../models/Product.js";
import { normalizeTShirtCategories } from "../utils/backfillProducts.js";
import { TSHIRT_CATEGORY_PATTERN } from "../utils/tshirt.js";
import { MAX_TSHIRT_ARTWORK_BYTES, renderTShirtMockup, TSHIRT_TEMPLATE_VERSION } from "../utils/tshirtMockup.js";

const dryRun = process.argv.includes("--dry-run");
const outdated = {
  category: TSHIRT_CATEGORY_PATTERN,
  "mockup.templateVersion": { $ne: TSHIRT_TEMPLATE_VERSION },
};

async function downloadSource(source) {
  if (!source) throw new Error("Original artwork is missing");
  const url = new URL(source);
  const cloudPath = `/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`;
  if (url.origin !== "https://res.cloudinary.com" || !url.pathname.startsWith(cloudPath)) {
    throw new Error("Original artwork is outside the configured Cloudinary image library");
  }
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20_000) });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Could not download the original artwork (HTTP ${response.status})`);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_TSHIRT_ARTWORK_BYTES) throw new Error("Original artwork exceeds 5 MB");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

async function refreshMockup(product) {
  const buffer = await downloadSource(product.image?.url);
  const preview = await renderTShirtMockup({ buffer });
  if (preview.error) throw new Error(preview.error);

  const asset = await uploadImage(preview.buffer, "products/tshirt-mockups");
  const result = await Product.collection.updateOne(
    {
      ...outdated,
      _id: product._id,
      "image.url": product.image.url,
      "mockup.publicId": product.mockup?.publicId || { $in: [null, ""] },
    },
    { $set: { mockup: { ...asset, templateVersion: preview.templateVersion } } }
  );
  if (!result.matchedCount) {
    await deleteImage(asset.publicId);
    throw new Error("Product changed during the refresh");
  }
}

await connectDB();
try {
  if (dryRun) {
    const count = await Product.countDocuments(outdated);
    console.log(`[dry run] ${count} T-Shirt mockup(s) need updating`);
  } else {
    const { modifiedCount } = await normalizeTShirtCategories();
    console.log(`Normalized ${modifiedCount} T-Shirt category value(s)`);
    let updated = 0;
    let failed = 0;
    const products = Product.find(outdated, "image mockup").lean().cursor();
    for await (const product of products) {
      try {
        await refreshMockup(product);
        updated++;
      } catch (error) {
        console.error(`T-Shirt ${product._id}: ${error.message}`);
        failed++;
      }
    }
    console.log(`Updated ${updated} T-Shirt mockup(s), ${failed} failed`);
    if (failed) process.exitCode = 1;
  }
} finally {
  await mongoose.disconnect();
}
