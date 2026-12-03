import Product from "../models/Product.js";
import { nextSku } from "./sku.js";
import { TSHIRT_CATEGORY, TSHIRT_CATEGORY_PATTERN } from "./tshirt.js";

export function normalizeTShirtCategories() {
  return Product.collection.updateMany(
    { category: { $regex: TSHIRT_CATEGORY_PATTERN, $ne: TSHIRT_CATEGORY } },
    { $set: { category: TSHIRT_CATEGORY } }
  );
}

// Runs at startup: normalize T-Shirt aliases and fill missing fields on older products.
export default async function backfillProducts() {
  await normalizeTShirtCategories();
  await Product.collection.updateMany({ status: { $exists: false } }, { $set: { status: "active" } });
  await Product.collection.updateMany({ countInStock: { $exists: false } }, { $set: { countInStock: 0 } });
  await Product.collection.updateMany(
    { $or: [{ description: { $exists: false } }, { description: "" }], name: { $type: "string" } },
    [{ $set: { description: "$name" } }]
  );
  const missing = await Product.find({ $or: [{ sku: { $exists: false } }, { sku: null }, { sku: "" }] }, "_id").sort({ createdAt: 1 });
  for (const p of missing) {
    await Product.collection.updateOne({ _id: p._id }, { $set: { sku: await nextSku() } });
  }
  if (missing.length) console.log(`SKU added to ${missing.length} existing product(s)`);
}
