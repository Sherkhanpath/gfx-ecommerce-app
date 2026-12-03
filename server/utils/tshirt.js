export const TSHIRT_CATEGORY = "T-Shirt";
export const TSHIRT_CATEGORY_KEY = "t-shirt";
export const TSHIRT_CATEGORY_PATTERN = /^\s*t\s*-?\s*shirt(?:\s*(?:👚|👕))?\s*$/i;
export const isTShirtCategory = (value) => typeof value === "string" && TSHIRT_CATEGORY_PATTERN.test(value.trim());
export const TSHIRT_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
export const TSHIRT_MATERIALS = ["Cotton", "Polyester", "Cotton Blend", "Linen"];
export const TSHIRT_FITS = ["Regular", "Slim", "Relaxed", "Oversized"];
export const TSHIRT_GENDERS = ["Men", "Women", "Unisex"];

function readVariants(input) {
  let variants = input;
  if (typeof input === "string") {
    try {
      variants = JSON.parse(input);
    } catch {
      return { error: "Variants must be a list of sizes and stock quantities" };
    }
  }
  if (!Array.isArray(variants) || !variants.length) return { error: "Select at least one size" };
  const sizes = new Set();
  for (const variant of variants) {
    if (!TSHIRT_SIZES.includes(variant?.size) || sizes.has(variant.size)) {
      return { error: "Select a valid size only once" };
    }
    if (!Number.isSafeInteger(variant.stock) || variant.stock < 0) {
      return { error: `Stock for ${variant.size} must be a whole number, 0 or more` };
    }
    sizes.add(variant.size);
  }
  const countInStock = variants.reduce((sum, { stock }) => sum + stock, 0);
  if (!Number.isSafeInteger(countInStock)) return { error: "Total stock is too large" };
  return { data: { variants: variants.map(({ size, stock }) => ({ size, stock })), countInStock } };
}

export function readTShirtFields(body, sections) {
  const { material, fit, gender, status, section } = body;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (!name) return { error: "Product name is required" };
  if (!description) return { error: "Description is required" };
  if (!TSHIRT_MATERIALS.includes(material)) return { error: "Select a fabric/material" };
  if (!TSHIRT_FITS.includes(fit)) return { error: "Select a fit" };
  if (!TSHIRT_GENDERS.includes(gender)) return { error: "Select a gender" };
  if (!["active", "inactive"].includes(status)) return { error: "Status must be Active or Inactive" };
  if (!sections.includes(section)) return { error: "Select a module" };

  const readRate = (rate) => ["string", "number"].includes(typeof rate) ? Number(rate) : NaN;
  const oldRate = readRate(body.oldRate);
  const newRate = readRate(body.newRate);
  if (!Number.isFinite(oldRate) || oldRate <= 0) return { error: "Old rate must be more than 0" };
  if (!Number.isFinite(newRate) || newRate <= 0) return { error: "New rate must be more than 0" };
  if (newRate >= oldRate) return { error: "New rate must be lower than Old rate" };

  const inventory = readVariants(body.variants);
  if (inventory.error) return inventory;
  return {
    data: {
      category: TSHIRT_CATEGORY, name, description, material, fit, gender, status, section,
      oldRate, newRate, price: newRate, ...inventory.data,
    },
  };
}
