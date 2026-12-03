import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { MB, sniffType } from "./imageCheck.js";

export const TSHIRT_TEMPLATE_VERSION = "white-front-v3";
export const MAX_TSHIRT_ARTWORK_BYTES = 5 * MB;
const templatePath = fileURLToPath(new URL("../assets/tshirt-white-front-v1.webp", import.meta.url));
// The shirt's front chest is about 500 px wide on the 900 x 1200 template.
const printArea = { left: 282, top: 285, width: 336, height: 420 };
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };

function isLightGray(data, offset) {
  const low = Math.min(data[offset], data[offset + 1], data[offset + 2]);
  const high = Math.max(data[offset], data[offset + 1], data[offset + 2]);
  return low >= 210 && high - low <= 12;
}

function hasCheckerEdge(data, channels, start, step, length) {
  const runs = [];
  let previousShade;
  let lastChange = 0;
  for (let i = 0; i < length; i++) {
    const offset = (start + i * step) * channels;
    if (data[offset + 3] !== 255 || !isLightGray(data, offset)) return false;
    const value = data[offset + 1];
    if (value > 238 && value < 247) continue; // anti-aliased boundary between two checks
    const light = value >= 247;
    if (light === previousShade) continue;
    if (previousShade !== undefined && lastChange > 0) runs.push(i - lastChange);
    previousShade = light;
    lastChange = i;
  }
  if (runs.length < 6) return false;
  runs.sort((a, b) => a - b);
  const median = runs[Math.floor(runs.length / 2)];
  return runs.filter((run) => Math.abs(run - median) <= median * 0.4).length >= runs.length * 0.75;
}

function clearCheckerboard(data, { width, height, channels }) {
  const bottom = (height - 1) * width;
  const edges = [[0, 1, width], [bottom, 1, width], [0, width, height], [width - 1, width, height]];
  if (!edges.every(([start, step, length]) => hasCheckerEdge(data, channels, start, step, length))) return;

  // Some uploads flatten a transparency preview. Clear the detected backdrop from the edges inward.
  const queue = new Uint32Array(width * height);
  let end = 0;
  const clear = (pixel) => {
    const offset = pixel * channels;
    if (!data[offset + 3] || !isLightGray(data, offset)) return;
    data[offset + 3] = 0;
    queue[end++] = pixel;
  };
  for (const [start, step, length] of edges) {
    for (let i = 0; i < length; i++) clear(start + i * step);
  }
  for (let i = 0; i < end; i++) {
    const pixel = queue[i];
    const x = pixel % width;
    if (x > 0) clear(pixel - 1);
    if (x < width - 1) clear(pixel + 1);
    if (pixel >= width) clear(pixel - width);
    if (pixel < bottom) clear(pixel + width);
  }
}

function artworkBounds(data, { width, height, channels }) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  let alpha = channels - 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++, alpha += channels) {
      if (data[alpha] === 0) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = y;
    }
  }
  if (right < 0) return null;
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

export async function renderTShirtMockup(file) {
  if (!file) return { error: "Picture is required" };
  if (file.buffer?.length > MAX_TSHIRT_ARTWORK_BYTES || !sniffType(file.buffer)) {
    return { error: "Upload a JPG, PNG or WebP picture up to 5 MB" };
  }
  let print;
  try {
    const { data, info } = await sharp(file.buffer, { limitInputPixels: 25_000_000 })
      .autoOrient()
      .toColourspace("srgb")
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    clearCheckerboard(data, info);
    const bounds = artworkBounds(data, info);
    if (!bounds) return { error: "Choose a picture with visible artwork." };
    print = await sharp(data, { raw: info })
      .extract(bounds)
      .resize(printArea.width, printArea.height, {
        fit: "contain", position: "centre", background: transparent,
      })
      .png()
      .toBuffer();
  } catch {
    return { error: "Could not read the product image. Choose a valid JPG, PNG or WebP." };
  }

  // Multiply the print against the white shirt so the fabric shading shows through.
  const buffer = await sharp(templatePath)
    .composite([{ input: print, left: printArea.left, top: printArea.top, blend: "multiply" }])
    .webp({ quality: 90 })
    .toBuffer();
  const previewToken = createHash("sha256").update(TSHIRT_TEMPLATE_VERSION).update(file.buffer).update(buffer).digest("hex");
  return { buffer, previewToken, templateVersion: TSHIRT_TEMPLATE_VERSION };
}
