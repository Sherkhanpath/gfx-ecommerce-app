import Counter from "../models/Counter.js";

// Next unique SKU, e.g. CASE-0001 (atomic counter, so two products never get the same number)
export async function nextSku() {
  const c = await Counter.findOneAndUpdate({ _id: "productSku" }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  return `CASE-${String(c.seq).padStart(4, "0")}`;
}
