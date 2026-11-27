import { imageUpload } from "../utils/imageCheck.js";

// One picture ("image" field): JPG / PNG / WebP, max 5 MB. Checked by bytes and extension.
export default imageUpload([{ name: "image" }], { single: true });
