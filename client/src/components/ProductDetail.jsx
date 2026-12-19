import { useState } from "react";
import { CreditCard, Star } from "lucide-react";
import { BRAND_NAME } from "../config.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { brandOfModel, modelLabel } from "../data/devices.js";
import { calcDiscount, imageUrl, toCard } from "../data/productCards.js";
import { formatPrice } from "../data/products.js";
import useModelTemplate from "../hooks/useModelTemplate.js";
import { CoverPhoto, useOutlineMask } from "./CoverArt.jsx";
import SmartImage from "./SmartImage.jsx";

function ProductGallery({ card, name, mainImage, sideImage, saved }) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState("main");
  const template = useModelTemplate(card, saved);
  const mask = useOutlineMask(template);
  const views = [
    { key: "main", label: t("Main View"), image: mainImage },
    { key: "side", label: t("Side View"), image: sideImage },
  ].filter(({ image }) => image);
  const current = views.find(({ key }) => key === selected) ?? views[0];
  const imageLabel = current && `${name} · ${current.label}`;

  return (
    <div className="flex min-w-0 flex-col">
      <div className="relative h-[clamp(16rem,55svh,30rem)] lg:h-[535px]">
        <div className="absolute inset-0">
          {current?.key === "main" && template ? (
            <div role="img" aria-label={imageLabel} className="flex h-full items-center justify-center">
              <div className="flex aspect-[3/5] h-full max-w-full items-center">
                <CoverPhoto image={current.image} template={template} mask={mask} frame={3 / 5} width={1200} artworkFit="contain" />
              </div>
            </div>
          ) : current ? (
            <SmartImage
              key={current.key}
              src={current.image}
              alt={imageLabel}
              variant="product"
              width={1200}
              eager
              className="h-full w-full"
            />
          ) : (
            <div className="grid h-full place-items-center text-sm text-gray-500">{t("Image unavailable")}</div>
          )}
        </div>
      </div>
      {views.length === 1 && <p className="mt-3 text-center text-sm font-semibold text-gray-600">{current.label}</p>}
      {views.length > 1 && (
        <ul className="mt-3 flex justify-center gap-4" aria-label={t("Product views")}>
          {views.map(({ key, label, image }) => (
            <li key={key}>
              <button
                type="button"
                aria-label={label}
                aria-pressed={current.key === key}
                onClick={() => setSelected(key)}
                className="grid size-[90px] justify-items-center gap-1 border-b-2 border-transparent pb-1 text-base font-semibold text-gray-600 hover:border-gray-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-diwali aria-pressed:border-diwali lg:size-[110px]"
              >
                {key === "main" && template ? (
                  <div aria-hidden="true" className="aspect-[3/5] h-14 lg:h-[76px]">
                    <CoverPhoto image={image} template={template} mask={mask} frame={3 / 5} width={144} artworkFit="contain" />
                  </div>
                ) : (
                  <SmartImage src={image} variant="product" width={144} className="h-14 w-full lg:h-[76px]" />
                )}
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ProductDetail({ product, paymentMethods = [] }) {
  const { t } = useLanguage();
  const card = toCard(product);
  const name = product.name || card.title;
  const primaryModel = product.primaryModelId || product.modelId || card.modelIds[0];
  const available = (product.coverVariants || []).filter((v) => v.mainUrl);
  const hasPublishedCover = Boolean(product.primaryMainUrl);
  const primaryVariant = available.find((v) => v.modelId === primaryModel);
  // A legacy cover can have artwork for its primary model and renders only for other models.
  const useModelPicker = !hasPublishedCover && Boolean(primaryVariant);
  const extraPreviews = useModelPicker ? [] : available.filter((v) => v.modelId !== primaryModel);
  const [model, setModel] = useState("");
  const selectedVariant = available.find((v) => v.modelId === model);
  const variant = selectedVariant || primaryVariant;
  const brands = [...new Map(available.map((v) => [v.brandId, v.brandName]))];
  const models = available.filter((v) => v.brandId === variant?.brandId);
  const displayModel = hasPublishedCover ? primaryModel : variant?.modelId || primaryModel;
  const device = displayModel ? modelLabel(displayModel) : product.device;
  const hasDescription = product.description && product.description !== name;
  const description = hasDescription
    ? product.description
    : device && t("Made for {device}.", { device });
  const primaryImage = product.primaryMainUrl || primaryVariant?.mainUrl ||
    (product.images?.back?.url ? imageUrl({ image: product.images.back }) : card.image);
  const mainImage = selectedVariant?.mainUrl || primaryImage;
  const sideImage = variant ? variant.sideUrl : card.views.find(({ key }) => key === "side")?.url;
  const discount = calcDiscount(card.oldPrice, card.price);
  const hasOldPrice = Number.isFinite(card.oldPrice) && Number.isFinite(card.price) && card.oldPrice > card.price;
  const otherModels = [...new Set(card.modelIds)].filter((id) => id !== primaryModel && brandOfModel(id));

  return (
    <article className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] lg:gap-6">
      <ProductGallery
        key={`${card.id}:${variant?.modelId || ""}`}
        card={card} name={name} mainImage={mainImage} sideImage={sideImage} saved={hasPublishedCover || Boolean(variant)}
      />
      <div className="min-w-0">
        <p className="text-[10px] font-semibold leading-4 text-gray-600 lg:text-[11px]">{BRAND_NAME}</p>
        <h1 className="mt-1 break-words text-[25px] font-bold leading-8 tracking-tight text-maroon lg:text-[28px] lg:leading-[35px]">{name}</h1>
        {description && <p className="mt-2 text-[13px] leading-5 text-gray-600 lg:text-sm">{description}</p>}
        {available.length === 1 && hasDescription && (
          <p className="mt-2 text-[13px] leading-5 text-gray-600 lg:text-sm">{device}</p>
        )}
        {extraPreviews.length > 0 && (
          <div className="mt-3 flex flex-wrap items-end gap-2 text-[13px] leading-5 text-gray-700 lg:text-sm">
            <label className="min-w-0 flex-1">
              <span className="block font-medium">{t("Preview on Other Models")}</span>
              <select
                className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5"
                value={selectedVariant?.modelId || ""}
                onChange={(e) => setModel(e.target.value)}
              >
                <option value="" disabled>{t("Select a model")}</option>
                {extraPreviews.map((v) => <option key={v.modelId} value={v.modelId}>{modelLabel(v.modelId)}</option>)}
              </select>
            </label>
            {selectedVariant && (
              <button type="button" onClick={() => setModel("")} className="px-2 py-1.5 font-medium text-maroon underline">
                {t("Back to Original")}
              </button>
            )}
          </div>
        )}
        {useModelPicker && available.length > 1 && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-[13px] leading-5 text-gray-700 lg:text-sm">
            <label className="min-w-0">
              <span className="block font-medium">{t("Brand")}</span>
              <select
                className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5"
                value={variant.brandId}
                onChange={(e) => setModel(available.find((v) => v.brandId === e.target.value).modelId)}
              >
                {brands.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <label className="min-w-0">
              <span className="block font-medium">{t("Model")}</span>
              <select className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5" value={variant.modelId} onChange={(e) => setModel(e.target.value)}>
                {models.map((v) => <option key={v.modelId} value={v.modelId}>{v.modelName}</option>)}
              </select>
            </label>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[17px] font-bold leading-6 text-maroon lg:text-[18px]">{formatPrice(card.price)}</span>
          {hasOldPrice && <s className="text-[15px] leading-5 text-gray-500 lg:text-[16px]">{formatPrice(card.oldPrice)}</s>}
          {discount > 0 && (
            <span className="flex size-14 shrink-0 flex-col items-center justify-center rounded-full bg-amber-100 text-xs font-bold leading-tight text-amber-900">
              <span>{discount}%</span>
              <span className="text-xs">{t("OFF")}</span>
            </span>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="flex gap-0.5" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star key={star} size={20} className={star <= 4 ? "fill-diwali text-diwali" : "text-stone-400"} />
            ))}
          </span>
          <span className="text-[13px] font-medium leading-5 text-gray-600 lg:text-sm">{t("Demo rating")} · 4/5</span>
        </div>

        <section aria-labelledby="product-payment" className="mt-4 rounded-2xl border border-gray-200 bg-gray-50 p-4">
          <h2 id="product-payment" className="flex items-center gap-2 text-[13px] font-semibold leading-5 text-gray-700 lg:text-sm">
            <CreditCard size={20} aria-hidden="true" /> {t("Payment")}
          </h2>
          {paymentMethods.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5 text-[13px] leading-5 text-gray-600 lg:text-sm">
              {paymentMethods.map((method) => (
                <li key={method} className="rounded-md border border-gray-200 bg-white px-2 py-1">{method}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[13px] font-semibold leading-5 text-gray-600 lg:text-sm">{t("Coming Soon")}</p>
          <button type="button" disabled className="mt-2 min-h-11 w-full cursor-not-allowed rounded-lg bg-gray-200 text-[13px] font-semibold leading-5 text-gray-600 lg:text-sm">
            {t("Buy Now")}
          </button>
        </section>
        {!hasPublishedCover && available.length === 0 && otherModels.length > 0 && (
          <section aria-labelledby="product-compatibility" className="mt-5 border-t border-stone-200 pt-4">
            <h2 id="product-compatibility" className="text-[13px] font-semibold leading-5 text-maroon lg:text-sm">{t("Also available for")}</h2>
            <ul className="mt-2 space-y-1 text-[13px] leading-5 text-gray-600 lg:text-sm">
              {otherModels.map((id) => <li key={id}>{modelLabel(id)}</li>)}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
