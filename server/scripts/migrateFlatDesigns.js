// Moves the old "flat design" products into the new Cover collection.
//   npm run migrate-flat-designs -- --dry-run     print the plan only, writes nothing
//   npm run migrate-flat-designs                  do it
// For every product that has the old flatDesign: creates a Cover that REUSES the same Cloudinary asset
// (no new upload), then removes the flatDesign field from that product (the asset is NOT deleted).
// Also copies the old iPhone 11 template to ModelTemplate for "apple-iphone-11".
// Safe to run twice: a cover is matched by its Cloudinary id, so no duplicates are created.
import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Cover from "../models/Cover.js";
import ModelTemplate from "../models/ModelTemplate.js";

const MODEL_ID = "apple-iphone-11";
const dryRun = process.argv.includes("--dry-run");
const stats = { covers: 0, cleaned: 0, skipped: [], template: "none" };

await connectDB();
const db = mongoose.connection;
// Raw collections: the Product schema no longer knows flatDesign, so it would hide the field
const products = db.collection("products");

// ---- products with an old flat design ----
const rows = await products.find({ "flatDesign.url": { $exists: true, $nin: ["", null] } }).toArray();
console.log(`${dryRun ? "[dry run] " : ""}${rows.length} product(s) with a flat design`);

for (const p of rows) {
  const { url, publicId } = p.flatDesign;
  const label = `"${p.name}" (${p._id})`;
  try {
    // Already migrated? (matched by the Cloudinary asset it reuses)
    let cover = await Cover.findOne({ "image.url": url });
    if (!cover && publicId) cover = await Cover.findOne({ "image.publicId": publicId });

    if (!cover) {
      const { oldRate, newRate } = p;
      if (!(oldRate > 0) || !(newRate >= 0) || !(newRate < oldRate)) {
        stats.skipped.push(`${label}: invalid rates (old ${oldRate}, new ${newRate})`);
        continue;
      }
      const data = {
        image: { url, publicId: publicId || "" },
        name: p.name,
        oldRate,
        newRate,
        discount: Math.round(((oldRate - newRate) / oldRate) * 100),
        models: [MODEL_ID],
        visible: p.hidden !== true,
      };
      console.log(`  + cover for ${label}`);
      if (!dryRun) await Cover.create(data);
      stats.covers++;
    } else {
      console.log(`  = cover already exists for ${label}`);
    }

    // The cover now owns the asset: drop the field from the product only (never the Cloudinary file)
    console.log(`  - flatDesign removed from ${label}`);
    if (!dryRun) await products.updateOne({ _id: p._id }, { $unset: { flatDesign: "" } });
    stats.cleaned++;
  } catch (e) {
    stats.skipped.push(`${label}: ${e.message}`);
  }
}

// ---- old iPhone 11 template (collection "devicetemplates", model "iphone-11") ----
const old = await db.collection("devicetemplates").findOne({ model: "iphone-11" });
if (!old?.template?.url) {
  stats.template = "no old template";
} else if (await ModelTemplate.exists({ modelId: MODEL_ID })) {
  stats.template = "already exists";
} else {
  if (!dryRun) await ModelTemplate.create({ modelId: MODEL_ID, template: { url: old.template.url, publicId: old.template.publicId || "" } });
  stats.template = dryRun ? "would be copied" : "copied";
}

console.log("\nSummary" + (dryRun ? " (dry run, nothing was written)" : ""));
console.log(`  covers ${dryRun ? "to create" : "created"}: ${stats.covers}`);
console.log(`  products ${dryRun ? "to clean" : "cleaned"}: ${stats.cleaned}`);
console.log(`  template: ${stats.template}`);
console.log(`  skipped: ${stats.skipped.length}`);
stats.skipped.forEach((s) => console.log(`    ${s}`));
await mongoose.disconnect();
