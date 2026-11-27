import Product from "../models/Product.js";
import { nextSku } from "./sku.js";

// Runs at startup: old products get a SKU, status Active, stock 0 and a description (copied from the old name).
// Safe to run every time; it only touches products that are missing a value.
export default async function backfillProducts() {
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
