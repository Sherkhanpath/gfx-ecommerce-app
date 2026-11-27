// The one place that turns a Cloudinary picture address into a small, optimised one.
// Inserts "f_auto,q_auto,w_<width>" right after "/upload/" (right format, right quality, right size).
// Use width 400 for cards, 800 for popups and 1600 for banners. Other addresses (local files, data: / blob:
// urls, other hosts) are returned unchanged. Already optimised addresses are not changed twice.
const MARK = "/upload/";

export function cloudinaryUrl(url, width) {
  if (!url || typeof url !== "string" || !width) return url || "";
  if (!url.includes("res.cloudinary.com")) return url;
  const at = url.indexOf(MARK);
  if (at === -1 || url.startsWith("f_auto,q_auto,w_", at + MARK.length)) return url;
  return `${url.slice(0, at + MARK.length)}f_auto,q_auto,w_${width}/${url.slice(at + MARK.length)}`;
}

export default cloudinaryUrl;
