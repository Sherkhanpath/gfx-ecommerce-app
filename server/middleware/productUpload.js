import { imageUpload, MB } from "../utils/imageCheck.js";

// Product pictures: the design ("image", used as the Back view) plus the optional Side view.
// A fitted 1000 x 2000 RGBA PNG can exceed 5 MB. Side uploads keep the default limit.
export default imageUpload([{ name: "image", maxBytes: 10 * MB }, { name: "sideImage" }]);
