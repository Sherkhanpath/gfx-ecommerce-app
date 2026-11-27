import Product from "../models/Product.js";

// Build order lines and total from product ids, using DB prices (never trust client prices)
// items: [{ product: "<id>", qty: 2 }]
export default async function calcTotal(items = []) {
  const lines = [];
  let total = 0;
  for (const item of items) {
    const product = await Product.findById(item.product);
    if (!product || product.status === "inactive") throw new Error("Product not found");
    const qty = Math.max(1, Number(item.qty) || 1);
    lines.push({ product: product._id, name: product.name, price: product.price, qty });
    total += product.price * qty;
  }
  return { lines, total };
}
