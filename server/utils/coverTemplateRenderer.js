import { createHash } from "node:crypto";
import sharp from "sharp";

export const COVER_WIDTH = 1000;
export const COVER_HEIGHT = 2000;
const imageOptions = { limitInputPixels: 25_000_000 };
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const png = (data, width, height) => sharp(data, { raw: { width, height, channels: 4 } }).png();

function flood(start, open, visited, queue, width, height) {
  let count = 0;
  const push = (pixel) => {
    if (visited[pixel] || !open(pixel)) return;
    visited[pixel] = 1;
    queue[count++] = pixel;
  };
  push(start);
  for (let i = 0; i < count; i++) {
    const pixel = queue[i];
    const x = pixel % width;
    if (x > 0) push(pixel - 1);
    if (x + 1 < width) push(pixel + 1);
    if (pixel >= width) push(pixel - width);
    if (pixel < width * (height - 1)) push(pixel + width);
  }
  return count;
}

function visitOutside(open, seen, queue, width, height) {
  for (let x = 0; x < width; x++) {
    flood(x, open, seen, queue, width, height);
    flood(x + (height - 1) * width, open, seen, queue, width, height);
  }
  for (let y = 0; y < height; y++) {
    flood(y * width, open, seen, queue, width, height);
    flood((y + 1) * width - 1, open, seen, queue, width, height);
  }
}

export async function prepareCoverTemplate(original) {
  const src = sharp(original, imageOptions);
  const { format, width, height } = await src.metadata();
  if (format !== "png" || width / height < 0.4 || width / height > 0.6) {
    throw new Error("Use a tall, transparent phone-case PNG");
  }

  const w = COVER_WIDTH, h = COVER_HEIGHT;
  const pixels = await src.resize(w, h, { fit: "contain", background: clear })
    .toColourspace("srgb").ensureAlpha().raw().toBuffer();
  const seen = new Uint8Array(w * h);
  const queue = new Uint32Array(w * h);
  const open = (pixel) => pixels[pixel * 4 + 3] < 128;
  visitOutside(open, seen, queue, w, h);

  // The largest enclosed opening is the printable back. Separate holes stay clear.
  let printable = new Uint32Array();
  for (let p = 0; p < w * h; p++) {
    if (seen[p] || !open(p)) continue;
    const size = flood(p, open, seen, queue, w, h);
    if (size > printable.length) printable = queue.slice(0, size);
  }
  if (printable.length < w * h * 0.2) {
    throw new Error("The template needs a closed border and a transparent printable opening");
  }
  let left = w, right = 0, top = h, bottom = 0;
  const alphaMask = Buffer.alloc(w * h * 4);
  for (const pixel of printable) {
    const x = pixel % w;
    const y = Math.floor(pixel / w);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    alphaMask[pixel * 4 + 3] = 255;
  }
  const [frame, printMask] = await Promise.all([png(pixels, w, h).toBuffer(), png(alphaMask, w, h).toBuffer()]);
  const version = createHash("sha256").update("cover-template-v1").update(frame).update(printMask).digest("hex");
  return { version, frame, printMask, bounds: { left, top, width: right - left + 1, height: bottom - top + 1 } };
}

export async function renderCoverMain(source, { frame, printMask, bounds }) {
  const fitted = await sharp(source, imageOptions).autoOrient()
    .resize(bounds.width, bounds.height, { fit: "cover" }).png().toBuffer();
  const placed = await sharp({ create: { width: COVER_WIDTH, height: COVER_HEIGHT, channels: 4, background: clear } })
    .composite([{ input: fitted, left: bounds.left, top: bounds.top }]).png().toBuffer();
  const main = await sharp(placed)
    .composite([{ input: printMask, blend: "dest-in" }, { input: frame }]).png().toBuffer();
  return { main, fitted, bounds };
}

export async function renderCoverSide(template, { fitted, bounds }) {
  const { data, info: { width, height } } = await sharp(template, imageOptions)
    .toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alpha = (x, y) => data[(y * width + x) * 4 + 3];
  // An opaque side photo can have the same flat backdrop as the existing side tool.
  if (alpha(0, 0) > 240 && alpha(width - 1, 0) > 240 && alpha(0, height - 1) > 240) {
    const backdrop = [...data.subarray(0, 3)];
    const matches = (p) => backdrop.reduce((sum, v, i) => sum + Math.abs(v - data[p * 4 + i]), 0) < 45;
    const outside = new Uint8Array(width * height);
    visitOutside(matches, outside, new Uint32Array(width * height), width, height);
    for (let p = 0; p < outside.length; p++) if (outside[p]) data[p * 4 + 3] = 0;
  }
  const column = new Uint32Array(width);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) if (alpha(x, y) >= 40) column[x]++;
  }
  const longest = column.reduce((max, n) => Math.max(max, n), 0);
  if (longest < height / 3) throw new Error("The side template has no usable case outline");
  const left = column.findIndex((n) => n >= longest * 0.8);
  const right = column.findLastIndex((n) => n >= longest * 0.8);
  const middle = Math.floor((left + right) / 2);
  let top = 0;
  let bottom = height - 1;
  while (top < height && alpha(middle, top) < 40) top++;
  while (bottom > top && alpha(middle, bottom) < 40) bottom--;
  if (right - left < 4 || bottom - top < height / 3) throw new Error("The side template has no printable body");
  const rim = Math.max(1, Math.round((right - left) * 0.035));
  const w = right - left + 1;
  const h = bottom - top + 1;
  const stripWidth = Math.max(1, Math.round(bounds.width * 0.05));
  const strip = await sharp(fitted).extract({ left: bounds.width - stripWidth, top: 0, width: stripWidth, height: bounds.height })
    .resize(w, h, { fit: "fill" }).toColourspace("srgb").removeAlpha().raw().toBuffer();
  for (let y = rim; y < h - rim; y++) {
    for (let x = rim; x < w - rim; x++) {
      const sx = left + x, sy = top + y;
      if ([alpha(sx, sy), alpha(sx - rim, sy), alpha(sx + rim, sy), alpha(sx, sy - rim), alpha(sx, sy + rim)].some((a) => a < 40)) continue;
      const dest = (sy * width + sx) * 4;
      const src = (y * w + x) * 3;
      const shade = 0.7 + (data[dest] + data[dest + 1] + data[dest + 2]) / 2550;
      for (let i = 0; i < 3; i++) data[dest + i] = Math.round(strip[src + i] * shade);
    }
  }
  return png(data, width, height).toBuffer();
}
