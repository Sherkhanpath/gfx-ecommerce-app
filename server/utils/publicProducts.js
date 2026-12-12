import { publicCoverVariants } from "./coverVariants.js";

export const PUBLIC_PRODUCT_FIELDS = "-sku -__v -updatedAt +coverVariantSet";
export const MODULE_PRODUCT_FILTER = { showInModule: { $ne: false } };
export const hasPreviewOnlyModels = (product) => Array.isArray(product?.coverVariantSet?.previewModelIds);

export function publicProduct(product, { detail = false, pilot = false } = {}) {
  if (!product.coverVariantSet && !pilot) return product;
  const { coverVariantSet, ...fields } = product.toObject();
  const primary = hasPreviewOnlyModels(product) && coverVariantSet.variants?.find(
    (variant) => variant.modelId === coverVariantSet.primaryModelId && variant.main?.url
  );
  if (primary) fields.primaryMainUrl = primary.main.url;
  if (detail && (primary || pilot)) Object.assign(fields, publicCoverVariants(product));
  return fields;
}
