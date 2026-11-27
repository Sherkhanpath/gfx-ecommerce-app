// Side view of the case, drawn as SVG and exported as a PNG file.
// Same canvas size as the Back template. Size, buttons and camera island come from the same rules as the Back template
// (sideSpec in phoneTemplate.js). iPhone: flat edges, mute + volume on the left, power on the right.
// Samsung: rounded edges, buttons on the right. Other brands: the generic side view.
import { GLOSS_STOPS, sideSpec } from "./phoneTemplate.js";

const DEFS = `<defs>
  <linearGradient id="shade" x1="0" x2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".08"/><stop offset=".18" stop-color="#fff" stop-opacity=".01"/>
    <stop offset=".55" stop-color="#000" stop-opacity=".07"/><stop offset=".85" stop-color="#fff" stop-opacity=".01"/><stop offset="1" stop-color="#fff" stop-opacity=".06"/>
  </linearGradient>
  <linearGradient id="gloss" x1="0" y1="0" x2="1" y2="1">${GLOSS_STOPS}</linearGradient>
  <linearGradient id="metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e3e5ec"/><stop offset=".5" stop-color="#6d707a"/><stop offset="1" stop-color="#bfc1ca"/></linearGradient>
  <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2a2e"/><stop offset=".3" stop-color="#08080a"/><stop offset=".7" stop-color="#030304"/><stop offset="1" stop-color="#232327"/></linearGradient>
  <linearGradient id="tab" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c1c1f"/><stop offset=".5" stop-color="#0a0a0b"/><stop offset="1" stop-color="#000"/></linearGradient>
</defs>`;

// Rounded rectangle path (same helper shape as the Back template)
const rrPath = (x, y, w, h, r) => {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
};

// Builds the SVG text. `edge` = data: URL of the 2D strip taken from the right edge of the Back template (just inside its black rim): it is stretched over the
// whole width and height of the case body (near-black when there is no design yet). The shading and gloss go on top.
export function buildSideSvg(modelId, edge = "") {
  const s = sideSpec(modelId);
  const { width: W, height: H, margin: M, length: L, thickness: T } = s;
  const cx = W / 2;
  const xl = cx - T / 2;
  const xr = cx + T / 2;
  const y0 = M;
  // flat edges (iPhone), fully rounded edges (Samsung), in between for the rest
  const rx = s.brand === "apple" ? T * 0.12 : s.brand === "samsung" ? T * 0.5 : T * 0.32;

  // raised camera island on the back side (right edge), near the top
  const raise = T * s.cameraRaise;
  const cy = y0 + L * s.cameraTop;
  const cl = L * s.cameraLen;
  const bump =
    `<rect x="${xr - rx * 0.5}" y="${cy}" width="${raise + rx * 0.5}" height="${cl}" rx="${Math.min(raise * 0.9, 14)}" fill="#050506" stroke="#2a2b30" stroke-width="2"/>` +
    `<rect x="${xr + raise - 5}" y="${cy + 8}" width="3" height="${Math.max(0, cl - 16)}" rx="1.5" fill="url(#metal)" opacity=".7"/>`;

  // buttons: black covers with a metal edge highlight, positioned like on the Back template
  const tabs = s.buttons
    .map(({ side, top, len }) => {
      const x = side === "L" ? xl - 13 : xr - 7;
      const y = y0 + L * top;
      const h = L * len;
      return (
        `<rect x="${x}" y="${y}" width="20" height="${h}" rx="7" fill="url(#tab)" stroke="#1d1d20" stroke-width="1.5"/>` +
        `<rect x="${side === "L" ? x + 1.5 : x + 12}" y="${y + 3}" width="2.5" height="${Math.max(0, h - 6)}" rx="1.25" fill="url(#metal)" opacity=".8"/>`
      );
    })
    .join("");

  const body = edge
    ? `<image href="${edge}" x="${xl}" y="${y0}" width="${T}" height="${L}" preserveAspectRatio="none"/>`
    : `<rect x="${xl}" y="${y0}" width="${T}" height="${L}" fill="#0a0a0c"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` + DEFS +
    `<clipPath id="bodyClip"><rect x="${xl}" y="${y0}" width="${T}" height="${L}" rx="${rx}"/></clipPath>` +
    tabs +
    `<g clip-path="url(#bodyClip)">${body}<rect x="${xl}" y="${y0}" width="${T}" height="${L}" fill="url(#shade)"/><rect x="${xl}" y="${y0}" width="${T}" height="${L}" fill="url(#gloss)" opacity=".35"/></g>` +
    // black rounded border: same thickness and color as the rim of the Back template
    `<path fill="${s.brand === "apple" ? "#050506" : "url(#rim)"}" fill-rule="evenodd" d="${rrPath(xl, y0, T, L, rx)}${rrPath(xl + s.border, y0 + s.border, T - 2 * s.border, L - 2 * s.border, Math.max(2, rx - s.border))}"/>` +
    `<rect x="${xl + 2}" y="${y0 + 2}" width="${T - 4}" height="${L - 4}" rx="${Math.max(0, rx - 2)}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>` +
    bump +
    `</svg>`;
}

// File or URL -> loaded <img>, or null when it cannot be read (fetched as a blob so the canvas is never tainted)
async function loadImage(src) {
  try {
    const blob = typeof src === "string" ? await (await fetch(src)).blob() : src;
    const url = URL.createObjectURL(blob);
    try {
      return await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = url;
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

// The final Back picture as pixels: the design cover-fitted behind the template, cut to the case outline (everything outside
// the phone is transparent), with the template frame on top. Same as the Back preview. Without a template: the design alone.
async function composeBack(designSrc, templateSrc) {
  const des = await loadImage(designSrc);
  if (!des) return null;
  const tpl = templateSrc ? await loadImage(templateSrc) : null;
  const base = tpl || des;
  const w = base.naturalWidth;
  const h = Math.max(1, Math.round((base.naturalHeight * w) / base.naturalWidth));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const k = Math.max(w / des.naturalWidth, h / des.naturalHeight);
  ctx.drawImage(des, (w - des.naturalWidth * k) / 2, (h - des.naturalHeight * k) / 2, des.naturalWidth * k, des.naturalHeight * k);
  let frame;
  if (tpl) {
    // outside of the case = transparent template pixels reachable from the picture edges (same rule as the Back preview mask)
    const t = document.createElement("canvas");
    t.width = w;
    t.height = h;
    const tctx = t.getContext("2d", { willReadFrequently: true });
    tctx.drawImage(tpl, 0, 0);
    const tp = tctx.getImageData(0, 0, w, h).data;
    frame = tp;
    const outside = new Uint8Array(w * h);
    const stack = [];
    const seed = (x, y) => {
      const i = y * w + x;
      if (!outside[i] && tp[i * 4 + 3] < 30) (outside[i] = 1, stack.push(i));
    };
    for (let x = 0; x < w; x++) (seed(x, 0), seed(x, h - 1));
    for (let y = 0; y < h; y++) (seed(0, y), seed(w - 1, y));
    while (stack.length) {
      const i = stack.pop();
      const x = i % w;
      const y = (i - x) / w;
      if (x > 0) seed(x - 1, y);
      if (x < w - 1) seed(x + 1, y);
      if (y > 0) seed(x, y - 1);
      if (y < h - 1) seed(x, y + 1);
    }
    const data = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < w * h; i++) if (outside[i]) data.data[i * 4 + 3] = 0;
    ctx.putImageData(data, 0, 0);
    ctx.drawImage(tpl, 0, 0, w, h);
  }
  return { px: ctx.getImageData(0, 0, w, h).data, frame, w, h };
}

const lumAt = (px, i) => 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];

// Find the opening in the frame independently of the artwork, which can itself be black.
async function edgeStripCanvas(designSrc, templateSrc) {
  const back = await composeBack(designSrc, templateSrc);
  if (!back) return null;
  const { px, frame, w, h } = back;
  const rows = [];
  let caseWidth = 0;
  const isRim = (i) => frame[i + 3] >= 128 && lumAt(frame, i) < 85;
  for (let y = 0; y < h; y++) {
    const offset = y * w;
    let left = 0, right = w - 1;
    while (left <= right && px[(offset + left) * 4 + 3] < 40) left++;
    while (right >= left && px[(offset + right) * 4 + 3] < 40) right--;
    caseWidth = Math.max(caseWidth, right - left + 1);
    if (frame) {
      while (right >= left && isRim((offset + right) * 4)) right--;
    }
    if (right >= left) rows.push({ offset, left, right });
  }
  const width = Math.max(1, Math.round(caseWidth * 0.05));
  const usable = rows.filter(({ left, right }) => right - left + 1 >= width);
  if (!usable.length) return null;
  const c = document.createElement("canvas");
  c.width = width;
  c.height = usable.length;
  const ctx = c.getContext("2d");
  const data = ctx.createImageData(width, c.height);
  usable.forEach(({ offset, right }, y) => {
    const end = (offset + right + 1) * 4;
    data.data.set(px.subarray(end - width * 4, end), y * width * 4);
  });
  ctx.putImageData(data, 0, 0);
  return c;
}

// The strip as a PNG data: URL (used by the drawn Side); "" when the design cannot be read.
async function edgeStrip(designSrc, templateSrc) {
  const c = await edgeStripCanvas(designSrc, templateSrc);
  return c ? c.toDataURL("image/png") : "";
}

// ---- Side from a real side-view picture uploaded by the admin ----
const OPAQUE = 40;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Runs of rows [from, to] where `has(y)` is true (gaps up to 2 rows are bridged, specks under 3 rows dropped)
function runsOf(n, has) {
  const runs = [];
  let start = -1, last = -1;
  for (let y = 0; y < n; y++) {
    if (!has(y)) continue;
    if (start >= 0 && y - last <= 3) last = y;
    else {
      if (start >= 0 && last - start >= 2) runs.push([start, last]);
      start = last = y;
    }
  }
  if (start >= 0 && last - start >= 2) runs.push([start, last]);
  return runs;
}

// Loads the side picture on a canvas (capped at 2400 px high) and makes sure it has real transparency around the case:
// a picture with an opaque background gets that background (the color of its corners) cleared from the edges inward.
async function loadSideCanvas(url) {
  const img = await loadImage(url);
  if (!img || !img.naturalWidth) return null;
  const k = Math.min(1, 2400 / img.naturalHeight);
  const w = Math.max(1, Math.round(img.naturalWidth * k));
  const h = Math.max(1, Math.round(img.naturalHeight * k));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  if (px[3] > 240 && px[(w - 1) * 4 + 3] > 240 && px[(h - 1) * w * 4 + 3] > 240) {
    const br = px[0], bg = px[1], bb = px[2];
    const same = (i) => Math.abs(px[i * 4] - br) + Math.abs(px[i * 4 + 1] - bg) + Math.abs(px[i * 4 + 2] - bb) < 60;
    const seen = new Uint8Array(w * h);
    const stack = [];
    const seed = (x, y) => {
      const i = y * w + x;
      if (!seen[i] && same(i)) (seen[i] = 1, stack.push(i));
    };
    for (let x = 0; x < w; x++) (seed(x, 0), seed(x, h - 1));
    for (let y = 0; y < h; y++) (seed(0, y), seed(w - 1, y));
    while (stack.length) {
      const i = stack.pop();
      const x = i % w;
      const y = (i - x) / w;
      px[i * 4 + 3] = 0;
      if (x > 0) seed(x - 1, y);
      if (x < w - 1) seed(x + 1, y);
      if (y > 0) seed(x, y - 1);
      if (y < h - 1) seed(x, y + 1);
    }
    ctx.putImageData(data, 0, 0);
  }
  return { canvas: c, px, w, h };
}

// Finds the case body in the side picture: the columns that are opaque for most of the height (buttons and the camera bump
// stick out of them), its top and bottom, and the runs of rows where something sticks out on the left / right.
function findBody({ px, w, h }) {
  const col = new Uint32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] >= OPAQUE) col[x]++;
  let max = 0;
  for (let x = 0; x < w; x++) if (col[x] > max) max = col[x];
  if (!max) return null;
  let x1 = -1, x2 = -1;
  for (let x = 0; x < w; x++) if (col[x] >= max * 0.6) (x1 < 0 && (x1 = x), (x2 = x + 1));
  if (x1 < 0 || x2 - x1 < 4) return null;
  const rowOpaque = (y) => {
    let n = 0;
    for (let x = x1; x < x2; x++) if (px[(y * w + x) * 4 + 3] >= OPAQUE) n++;
    return n >= (x2 - x1) * 0.5;
  };
  let y1 = 0, y2 = h - 1;
  while (y1 < h && !rowOpaque(y1)) y1++;
  while (y2 > y1 && !rowOpaque(y2)) y2--;
  if (y2 - y1 < 50) return null;
  const sticks = (y, from, to) => {
    for (let x = from; x < to; x++) if (px[(y * w + x) * 4 + 3] >= OPAQUE) return true;
    return false;
  };
  const left = runsOf(y2 - y1 + 1, (i) => sticks(y1 + i, 0, Math.max(0, x1 - 1))).map(([a, b]) => [a + y1, b + y1]);
  const right = runsOf(y2 - y1 + 1, (i) => sticks(y1 + i, Math.min(w, x2 + 1), w)).map(([a, b]) => [a + y1, b + y1]);
  return { x1, x2, y1, y2: y2 + 1, left, right };
}

// Builds the Side from the uploaded picture. The body of that picture is a mask: it is stretched to the Back's length and
// the real thickness, the buttons / camera bump are lined up with the Back's, and the mask is filled with the colors of the
// Back's right edge (row by row). The picture's own shading is kept on top, so shadows, highlights and metal edges stay.
// Returns null when the picture cannot be used (the drawn Side is the fallback).
async function sideFromImage(modelId, strip, url) {
  const src = await loadSideCanvas(url);
  const body = src && findBody(src);
  if (!body) return null;
  const s = sideSpec(modelId);
  const { width: W, height: H, margin: y0, length: L, thickness: T } = s;
  const xl = Math.round(W / 2 - T / 2);
  const xr = Math.round(W / 2 + T / 2);
  const top = Math.round(y0);
  const bottom = Math.round(y0 + L);
  const sx = (xr - xl) / (body.x2 - body.x1);

  // Where the buttons / camera bump of the Back are (centers, top to bottom); the picture's runs are lined up with them
  const mid = ({ top: t, len }) => y0 + L * (t + len / 2);
  const cam = y0 + L * (s.cameraTop + s.cameraLen / 2);
  const specL = s.buttons.filter((b) => b.side === "L").map(mid).sort((a, b) => a - b);
  const specR = s.buttons.filter((b) => b.side === "R").map(mid).sort((a, b) => a - b);
  let rightSpec = [...specR, cam].sort((a, b) => a - b);
  let drawBump = false;
  if (body.right.length !== rightSpec.length) {
    rightSpec = specR;
    drawBump = body.right.length === specR.length; // the picture has no bump of its own: it is drawn like the drawn Side
  }
  const pairs = [[body.y1, y0], [body.y2, y0 + L]];
  const pair = (runs, spec) => {
    if (runs.length === spec.length) runs.forEach((r, i) => pairs.push([(r[0] + r[1]) / 2, spec[i]]));
  };
  pair(body.left, specL);
  pair(body.right, rightSpec);
  pairs.sort((a, b) => a[0] - b[0]);
  const anchors = [];
  for (const p of pairs) {
    const last = anchors[anchors.length - 1];
    if (!last || (p[0] > last[0] && p[1] > last[1])) anchors.push(p); // keep the order sane
  }
  if (anchors[anchors.length - 1][0] !== body.y2) anchors.push([body.y2, y0 + L]);
  const srcRow = (dy) => {
    for (let i = 0; i < anchors.length - 1; i++) {
      const [s0, d0] = anchors[i];
      const [s1, d1] = anchors[i + 1];
      if (dy <= d1 || i === anchors.length - 2) return s0 + ((dy - d0) / (d1 - d0)) * (s1 - s0);
    }
    return body.y1;
  };

  // Picture rows stretched to the Back's length, body columns to the real thickness (the rest keeps the same horizontal scale)
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const ctx = out.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  const dx = xl - body.x1 * sx;
  for (let dy = top; dy < bottom; dy++) {
    const r = clamp(srcRow(dy + 0.5) - 0.5, 0, src.h - 1);
    ctx.drawImage(src.canvas, 0, r, src.w, 1, dx, dy, src.w * sx, 1);
  }

  const template = ctx.getImageData(0, 0, W, H);
  const px = template.data;
  const rowEdges = [];
  let shadeWhite = 0;
  for (let y = top; y < bottom; y++) {
    let left = xl, right = xr - 1;
    while (left <= right && px[(y * W + left) * 4 + 3] < OPAQUE) left++;
    while (right >= left && px[(y * W + right) * 4 + 3] < OPAQUE) right--;
    rowEdges.push({ left, right });
  }

  // Cut the body out of the uploaded artwork. Keep the original pixels on protrusions
  // and trace the curved outline with a thin black rim.
  const mask = new Uint8Array((xr - xl) * (bottom - top));
  const rim = Math.max(1, Math.round(T * 0.025));
  for (let y = top; y < bottom; y++) {
    const row = y - top;
    const { left, right } = rowEdges[row];
    const above = rowEdges[row - rim];
    const below = rowEdges[row + rim];
    const from = above && below ? Math.max(left + rim, above.left, below.left) : xr;
    const to = above && below ? Math.min(right - rim, above.right, below.right) : xl;
    for (let x = left; x <= right; x++) {
      const i = (y * W + x) * 4;
      if (px[i + 3] < OPAQUE) continue;
      if (x < from || x > to) {
        px[i] = px[i + 1] = px[i + 2] = 6;
        continue;
      }
      mask[row * (xr - xl) + x - xl] = px[i + 3];
      shadeWhite = Math.max(shadeWhite, lumAt(px, i));
      px[i + 3] = 0;
    }
  }

  const fill = document.createElement("canvas");
  fill.width = xr - xl;
  fill.height = bottom - top;
  const fillCtx = fill.getContext("2d");
  fillCtx.imageSmoothingEnabled = false;
  fillCtx.fillStyle = "#0a0a0c";
  fillCtx.fillRect(0, 0, fill.width, fill.height);
  if (strip) fillCtx.drawImage(strip, 0, 0, fill.width, fill.height);
  const colors = fillCtx.getImageData(0, 0, fill.width, fill.height);
  for (let row = 0; row < fill.height; row++) {
    for (let col = 0; col < fill.width; col++) {
      const j = row * fill.width + col;
      const i = ((top + row) * W + xl + col) * 4;
      // A flat black template has no shading. Normalize grey artwork to its brightest
      // body pixel, then apply its luminance as a 30% multiply layer.
      const shade = shadeWhite > 32 ? 0.7 + 0.3 * lumAt(px, i) / shadeWhite : 1;
      for (let channel = 0; channel < 3; channel++) colors.data[j * 4 + channel] *= shade;
      colors.data[j * 4 + 3] = mask[j];
    }
  }
  ctx.putImageData(template, 0, 0);
  fillCtx.putImageData(colors, 0, 0);
  ctx.globalCompositeOperation = "destination-over";
  ctx.drawImage(fill, xl, top);
  ctx.globalCompositeOperation = "source-over";

  if (drawBump) {
    const raise = T * s.cameraRaise;
    ctx.fillStyle = "#050506";
    ctx.strokeStyle = "#2a2b30";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(xr, y0 + L * s.cameraTop, raise, L * s.cameraLen, Math.min(raise * 0.9, 14));
    ctx.fill();
    ctx.stroke();
  }
  return new Promise((resolve) => out.toBlob((b) => resolve(b ? new File([b], "side.png", { type: "image/png" }) : null), "image/png"));
}

// PNG File of the Side view for a model. The colors come from the right edge of the final Back picture:
// `designSrc` = the product design (File or URL), `templateSrc` = the model's template (URL), as shown in the Back preview.
export async function generateSideFile(modelId, designSrc, templateSrc, sideTemplateUrl = "") {
  const { width, height } = sideSpec(modelId);
  if (sideTemplateUrl) {
    // a real side picture was uploaded: use it; the drawn Side below is only the fallback
    const strip = designSrc ? await edgeStripCanvas(designSrc, templateSrc) : null;
    const f = await sideFromImage(modelId, strip, sideTemplateUrl).catch(() => null);
    if (f) return f;
  }
  const svg = buildSideSvg(modelId, designSrc ? await edgeStrip(designSrc, templateSrc) : "");
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = width;
      c.height = height;
      c.getContext("2d").drawImage(img, 0, 0, width, height);
      c.toBlob((b) => (b ? resolve(new File([b], "side.png", { type: "image/png" })) : reject(new Error("Could not create the image"))), "image/png");
    };
    img.onerror = () => reject(new Error("Could not create the image"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}
