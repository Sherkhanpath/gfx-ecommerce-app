// Pure helpers for products (no storage and no network here)
import { API_URL } from "../config/api.js";
import { BRANDS } from "./phones.js";
import { TSHIRT_CATEGORY } from "./productCategories.js";

// Sections: key = what the API uses (?section=...), title = what people see
export const SECTION_LIST = [
  { key: "top", title: "Top Selling Products" },
  { key: "nameVibe", title: "Your Name, Your Vibe" },
  { key: "deal", title: "Exclusive Deal Of The Week" },
  { key: "coupleCase", title: "Couple Case" },
  { key: "nameCase", title: "Name Case" },
];
// Modules that have their own user page and navbar link: section key -> { path, title }
export const MODULE_PAGES = [
  { key: "coupleCase", title: "Couple Case", path: "/couple-case" },
  { key: "nameCase", title: "Name Case", path: "/name-case" },
];
export const sectionTitle = (key) => SECTION_LIST.find((s) => s.key === key)?.title ?? key;
// Accepts a key or a title and returns the key
export const sectionKey = (s) => SECTION_LIST.find((x) => x.key === s || x.title === s)?.key ?? s;

// All code reads the id like this
export const pid = (p) => p._id || p.id;

// Picture addresses from the server (relative paths get the API's origin)
const absolute = (url) => {
  if (!url || /^(https?:|data:|blob:)/.test(url)) return url || "";
  return new URL(url, new URL(API_URL).origin).href;
};
export const imageUrl = (p) => {
  if (p?.primaryMainUrl) return absolute(p.primaryMainUrl);
  if (p?.category === TSHIRT_CATEGORY && p.mockup?.url) return absolute(p.mockup.url);
  return absolute(p?.image?.url ?? (typeof p?.image === "string" ? p.image : ""));
};

// Hidden by the admin (public API normally leaves these out; this is a second check)
export const isHidden = (p) => p.hidden === true || p.isVisible === false || p.visible === false;

// Discount % = ((old - new) / old) x 100, rounded. Preview only: the server saves the real value.
export const calcDiscount = (oldRate, newRate) => {
  const o = Number(oldRate), n = Number(newRate);
  return o > 0 && n >= 0 && n < o ? Math.round(((o - n) / o) * 100) : "";
};

// API product -> the shape the existing cards and popup expect
export const toCard = (p, i = 0) => ({
  id: pid(p),
  title: p.description || p.name, // the description is shown where the name used to be
  price: p.newRate,
  oldPrice: p.oldRate,
  discount: p.discount ?? calcDiscount(p.oldRate, p.newRate) ?? 0,
  image: imageUrl(p),
  primaryMainUrl: p.primaryMainUrl,
  brands: BRANDS,
  modelIds: p.modelIds?.length ? p.modelIds : p.modelId ? [p.modelId] : [], // models this product is made for
  deviceLabel: p.device || "", // e.g. "Apple iPhone 11", shown on the card
  description: `Made for ${p.device}.`,
  features: ["Premium print finish", "Raised edges protect the camera and screen", "Made to order for your phone model"],
  rating: 4.5,
  reviews: 0,
  keywords: `${p.description || p.name} ${p.device}`.toLowerCase().split(/\s+/),
  order: p.createdAt ? Date.parse(p.createdAt) || i : i,
  section: sectionKey(p.section),
  // Extra views for the popup gallery (the Back view is the main picture); only the ones that exist
  views: [["side", p.images?.side?.url]].filter(([, u]) => u).map(([key, u]) => ({ key, url: absolute(u) })),
  stock: p.stock ?? p.countInStock, // undefined = not tracked (always available)
  ...(p.category === TSHIRT_CATEGORY && {
    category: p.category,
    title: p.name,
    description: p.description,
    features: [p.material, p.fit, p.gender].filter(Boolean),
    modelIds: [],
    deviceLabel: "",
    views: [],
    variants: p.variants ?? [],
    keywords: `${p.category} ${p.name} ${p.description} ${p.material} ${p.fit} ${p.gender}`.toLowerCase().split(/\s+/),
  }),
});

// Cart limits: at most 10 of one product, or the stock if that is lower
export const MAX_QTY = 10;
export const maxQtyFor = (p) => Math.min(MAX_QTY, (p.stock ?? p.countInStock) ?? MAX_QTY);

// Allowed picture types and size
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export function imageError(file) {
  if (!IMAGE_TYPES.includes(file.type)) return "Only JPG, PNG or WebP pictures are allowed";
  if (file.size > MAX_IMAGE_BYTES) return "Picture must be 5 MB or smaller";
  return "";
}
