// Single place to rename the store
export const BRAND_NAME = "GFX Gallery";
export const LOGO_SRC = "/images/logo.webp";

// Samsung Galaxy S25 Ultra cover in Top Selling Products.
const PRODUCT_DETAIL_PILOT_ID = "6afdc0b1aef1be014a84c42c";
export const productDetailPath = (id, hasPublishedCover = false) =>
  id && (hasPublishedCover || id === PRODUCT_DETAIL_PILOT_ID) ? `/product/${id}` : null;
export const PAYMENT_METHODS = (import.meta.env.VITE_PAYMENT_METHODS || "Razorpay")
  .split(",").map((method) => method.trim()).filter(Boolean);

// Phone brands shown on every product card ("For :- iPhone | Samsung | ...")
export const DEVICES = ["iPhone", "Samsung", "Oppo", "Google"];

// Contact details. WhatsApp number is digits only WITH country code (91 = India, assumed).
export const WHATSAPP_NUMBER = "919549084624";
export const WHATSAPP_TEXT = "Hi! I need help with a phone case.";
// Social profile links (leave empty to show an icon without a link)
export const SOCIAL_LINKS = {
  Instagram: "https://www.instagram.com/gfx_by_rahil/",
  YouTube: "https://www.youtube.com/@Gfx_by_rahil",
  Facebook: "https://www.facebook.com/share/1DUwiVU1uD/",
};
export const CONTACT_EMAIL = "designgalleryindiaoffical@gmail.com";
