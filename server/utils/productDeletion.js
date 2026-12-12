import { deleteImage } from "../config/cloudinary.js";
import Cover from "../models/Cover.js";
import ModelTemplate from "../models/ModelTemplate.js";
import Product from "../models/Product.js";
import SideTemplate from "../models/SideTemplate.js";
import { artworkFolder, coverPreviewAssetIds } from "./coverVariants.js";

export const isProductId = (id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);

export const removeProduct = (id) => Product.findOneAndDelete({ _id: id }).select("+coverVariantSet").lean();

function productAssets(product) {
  return [product.image, product.images?.back, product.images?.side, product.mockup, product.flatDesign,
    product.coverVariantSet?.sourceArtwork,
    ...(product.coverVariantSet?.variants || []).flatMap(({ main, side }) => [main, side])];
}

function deletionCandidates(products) {
  const candidates = new Map();
  for (const product of products) {
    const artwork = product.coverVariantSet?.sourceArtwork;
    const previewIds = new Set(coverPreviewAssetIds(product));
    const ownedPreviews = (product.coverVariantSet?.variants || [])
      .flatMap(({ main, side }) => [main, side])
      .filter((asset) => previewIds.has(asset?.publicId));
    const assets = [product.image, product.images?.back, product.images?.side, product.mockup, ...ownedPreviews];
    if (artwork?.publicId?.startsWith(`${artworkFolder}/`)) assets.push(artwork);

    for (const asset of assets) {
      if (!asset?.publicId) continue;
      if (!candidates.has(asset.publicId)) candidates.set(asset.publicId, new Set());
      if (asset.url) candidates.get(asset.publicId).add(asset.url);
    }
  }
  return candidates;
}

function findAssetReferences(model, paths, ids, urls) {
  const matches = paths.flatMap((path) => [
    { [`${path}.publicId`]: { $in: ids } },
    { [`${path}.url`]: { $in: urls } },
  ]);
  const projection = Object.fromEntries(paths.map((path) => [path, 1]));
  return model.collection.find({ $or: matches }, { projection }).toArray();
}

async function cleanupUnusedImages(candidates) {
  const ids = [...candidates.keys()];
  const urls = [...new Set([...candidates.values()].flatMap((urls) => [...urls]))];

  try {
    const [otherProducts, covers, backTemplates, sideTemplates] = await Promise.all([
      findAssetReferences(Product, ["image", "images.back", "images.side", "mockup", "flatDesign",
        "coverVariantSet.sourceArtwork", "coverVariantSet.variants.main", "coverVariantSet.variants.side"], ids, urls),
      findAssetReferences(Cover, ["image"], ids, urls),
      findAssetReferences(ModelTemplate, ["template"], ids, urls),
      findAssetReferences(SideTemplate, ["template"], ids, urls),
    ]);
    const assets = [
      ...otherProducts.flatMap(productAssets),
      ...covers.map(({ image }) => image),
      ...[...backTemplates, ...sideTemplates].map(({ template }) => template),
    ];
    const usedIds = new Set(assets.map((asset) => asset?.publicId));
    const usedUrls = new Set(assets.map((asset) => asset?.url));
    const unused = ids.filter((id) => !usedIds.has(id) && ![...candidates.get(id)].some((url) => usedUrls.has(url)));
    const results = await Promise.all(unused.map(deleteImage));
    return results.every((result) => result?.result === "ok" || result?.result === "not found");
  } catch (error) {
    console.error("Could not clean up deleted product images", error);
    return false;
  }
}

// Remove files only after the database deletes. Keep files when their references cannot be checked.
export async function cleanupDeletedProductImages(products) {
  try {
    const candidates = [...deletionCandidates(products)];
    let complete = true;
    const batchSize = 100;
    for (let offset = 0; offset < candidates.length; offset += batchSize) {
      const cleaned = await cleanupUnusedImages(new Map(candidates.slice(offset, offset + batchSize)));
      complete = complete && cleaned;
    }
    return complete;
  } catch (error) {
    console.error("Could not clean up deleted product images", error);
    return false;
  }
}
