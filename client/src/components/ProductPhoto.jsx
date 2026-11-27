import { CoverPhoto, useOutlineMask } from "./CoverArt.jsx";
import useModelTemplate from "../hooks/useModelTemplate.js";
import { cloudinaryUrl } from "../utils/cloudinaryUrl.js";
import { imageUrl, toCard } from "../data/productCards.js";

// Picture of an API product (wishlist, cart): the artwork inside the model's phone template,
// exactly like the product card and popup. Falls back to the plain picture only if the product has no model.
export default function ProductPhoto({ product, width = 400, className = "" }) {
  const card = toCard(product);
  const template = useModelTemplate(card);
  const mask = useOutlineMask(template);

  if (!template) {
    return <img src={cloudinaryUrl(imageUrl(product), width)} alt={product.name} loading="lazy" decoding="async" className={`h-full w-full bg-gray-50 object-contain ${className}`} />;
  }
  return (
    <div className={`pointer-events-none flex h-full w-full select-none items-center bg-gray-50 ${className}`}>
      <div className="w-full">
        <CoverPhoto image={card.image} template={template} mask={mask} frame={3 / 4} width={width} />
      </div>
    </div>
  );
}
