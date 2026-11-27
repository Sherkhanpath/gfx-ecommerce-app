// Checks a picked image by its real content (first bytes), not only by file.type.
const EXT_TYPE = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
const ALL = ["image/png", "image/jpeg", "image/webp"];

// Detects the type from the first bytes: PNG 89 50 4E 47, JPEG FF D8 FF, WebP "RIFF....WEBP"
export async function sniffType(file) {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const at = (i, ...v) => v.every((x, k) => b[i + k] === x);
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return "";
}

const extType = (name) => EXT_TYPE[String(name).split(".").pop().toLowerCase()] || "";

/**
 * Resolves "" when the file is fine, otherwise an error message.
 * options: { pngOnly: true } for templates, { maxBytes } (default 5 MB)
 */
export async function checkImage(file, { pngOnly = false, maxBytes = 5 * 1024 * 1024 } = {}) {
  const allowed = pngOnly ? ["image/png"] : ALL;
  const bySniff = await sniffType(file);
  const byExt = extType(file.name);
  // The file's real bytes must be an allowed image (a renamed text file or other format is not enough)
  if (!allowed.includes(bySniff) || (byExt && !allowed.includes(byExt))) {
    const only = pngOnly ? "Only PNG" : "Only JPG, PNG or WebP";
    if (!bySniff) return `${file.name} is not a valid image file. ${only} files are allowed`;
    return `${file.name} was detected as ${bySniff}. ${only} files are allowed`;
  }
  if (file.size > maxBytes) return `${file.name} must be ${Math.round(maxBytes / 1024 / 1024)} MB or smaller`;
  return "";
}

// Template PNGs must already be close to the phone's aspect ratio.
export async function templateShapeError(file) {
  let bmp;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    return ""; // cannot read it here: the server checks it again
  }
  const { width: w, height: h } = bmp;
  bmp.close?.();
  if (w / h < 0.4 || w / h > 0.6) {
    return `${file.name} is ${w} x ${h}. Use a tall phone-case PNG with a 1:2 size (for example 1000 x 2000 px).`;
  }
  return "";
}

function hasEmptyBorder(bmp) {
  // Look at a thin ring along the four edges: mostly white or transparent means a border / mockup
  const S = 120;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, S, S);
  const px = ctx.getImageData(0, 0, S, S).data;
  let edge = 0;
  let empty = 0;
  const ring = 3;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      if (x >= ring && x < S - ring && y >= ring && y < S - ring) continue;
      const i = (y * S + x) * 4;
      edge++;
      if (px[i + 3] < 20 || (px[i] > 238 && px[i + 1] > 238 && px[i + 2] > 238)) empty++;
    }
  }
  return empty / edge > 0.85;
}

const COVER_WIDTH = 1000;
const COVER_HEIGHT = 2000;
const INVALID_ARTWORK = "Choose a valid JPG, PNG or WEBP image.";

// Fit once so the preview, generated Side, and saved artwork use the same crop.
export async function prepareCoverArtwork(picked) {
  let bmp;
  try {
    const type = await sniffType(picked);
    if (!ALL.includes(type)) return { error: INVALID_ARTWORK };
    bmp = await createImageBitmap(picked);
    const { width, height } = bmp;
    if (width < 800 || height < 1600) {
      return { error: "Cover design must be at least 800 × 1600 px." };
    }

    const scale = Math.max(COVER_WIDTH / width, COVER_HEIGHT / height);
    const cropWidth = COVER_WIDTH / scale;
    const cropHeight = COVER_HEIGHT / scale;
    const canvas = document.createElement("canvas");
    canvas.width = COVER_WIDTH;
    canvas.height = COVER_HEIGHT;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, (width - cropWidth) / 2, (height - cropHeight) / 2, cropWidth, cropHeight, 0, 0, COVER_WIDTH, COVER_HEIGHT);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.95));
    if (!blob) throw new Error();
    const suffix = blob.type === "image/jpeg" ? "jpg" : blob.type.slice("image/".length);
    const file = new File([blob], `${picked.name.replace(/\.[^.]+$/, "")}.${suffix}`, { type: blob.type });
    const warnings = [];
    if (scale > 1) warnings.push("Image may look slightly blurry");
    if (hasEmptyBorder(bmp)) {
      warnings.push("This image has a white or empty border (it looks like a phone photo). Flat artwork cropped to its edges looks best.");
    }
    return { file, warnings };
  } catch {
    return { error: INVALID_ARTWORK };
  } finally {
    bmp?.close();
  }
}
