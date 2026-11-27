// Generates a phone-case template (transparent print area, black frame, camera block, flash, side buttons)
// for ANY model from rules on its name. Every model gets its own proportions, camera layout and buttons,
// plus a small per-model variation, so no two models are the same. Approximate shapes, not factory CAD.
import { brandOfModel, modelLabel } from "./devices.js";

const W = 1000;
const M = 24; // side margin so the buttons can stick out of the body

// stable 0..1 number from text (+ salt)
function rnd(text, salt = "") {
  let h = 2166136261;
  for (const c of text + salt) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

// ---- body size: [width mm, height mm] -> proportions ----
function bodySize(brand, name, id) {
  const n = name.toLowerCase();
  let s;
  if (/mini/.test(n)) s = [64.2, 131.5];
  else if (brand === "apple") {
    if (/pro max|plus|max/.test(n)) s = [77.8, 160.8];
    else if (/air/.test(n)) s = [74.7, 156.2];
    else if (/iphone 11$/.test(n)) s = [75.7, 150.9];
    else if (/pro/.test(n)) s = [71.5, 147.6];
    else s = [71.5, 146.7];
  } else if (/ultra/.test(n)) s = [77.6, 162.8];
  else if (/flip/.test(n)) s = [72, 166];
  else if (/fold/.test(n)) s = [73, 158];
  else if (/plus|\+|pro max|\bmax\b/.test(n)) s = [76.5, 160.5];
  else if (/\bpro\b/.test(n)) s = [74.2, 159];
  else if (/\b(fe|edge|neo|lite)\b/.test(n)) s = [72.5, 153];
  else if (/\b(a|m|c|y|hot|spark|smart|g|go|p|n|k|f)\d|\bnarzo\b|\bpova\b/.test(n)) s = [76.5, 165];
  else s = [74, 158];
  const j = 1 + (rnd(id, "h") - 0.5) * 0.06; // +-3% so neighbours differ a little
  return { ratio: s[0] / (s[1] * j), w: s[0], h: s[1] * j }; // ratio plus the body width / height in mm
}

// Body thickness in mm (brand-level rules, used by the Side view)
function thicknessMm(brand, name) {
  const n = name.toLowerCase();
  if (/air/.test(n) && brand === "apple") return 5.6;
  if (/mini/.test(n)) return 7.4;
  if (/ultra|pro max/.test(n)) return 8.5;
  if (brand === "apple") return 7.8;
  return 8.2;
}

// ---- camera layout by brand / series ----
function pickLayout(brand, name) {
  const n = name.toLowerCase();
  const pro = /pro|ultra|max|plus|\+/.test(n);
  switch (brand) {
    case "apple": {
      const num = parseInt((n.match(/iphone (\d+)/) || [])[1] || "0", 10);
      if (/air/.test(n)) return "barSingle";
      if (num >= 15 && /pro/.test(n)) return "ref3";
      if (num >= 17) return /pro/.test(n) ? "bar3" : /17e/.test(n) ? "single" : "bar2";
      if (/\de\b/.test(n)) return "single";
      if (/pro/.test(n)) return "square3";
      if (num === 16) return "pill2v";
      return "square2";
    }
    case "samsung":
      if (/flip/.test(n)) return "lens2";
      if (/fold/.test(n)) return "rect3";
      if (/galaxy s\d/.test(n)) return /ultra/.test(n) ? "lens4" : "lens3";
      if (/galaxy a[3-9]\d|galaxy m[3-9]\d/.test(n)) return "lens3";
      return "pill2v";
    case "google-pixel":
      return "bar";
    case "oneplus":
      return /nord/.test(n) ? "pill3v" : /open/.test(n) ? "rect3" : "round";
    case "xiaomi":
      return rnd(name, "L") < 0.5 ? "square4" : "rect3";
    case "redmi":
      return /note|pro/.test(n) ? "rect3" : /\b(a\d|\d+c|c\d)/.test(n) || /redmi 1\d c/.test(n) ? "pill2v" : "pill3v";
    case "poco":
      return /poco [fx]/.test(n) ? "rect3" : rnd(name, "L") < 0.4 ? "square4" : "pill2v";
    case "vivo":
      return /\b(y\d|t\dx?$|t\d$)/.test(n) ? "pill2v" : "round";
    case "iqoo":
      return /\bz\d/.test(n) ? "pill3v" : "round";
    case "oppo":
      return /find/.test(n) ? "round" : /reno|f\d+ pro/.test(n) ? "pill3v" : "pill2v";
    case "realme":
      return /gt|pro/.test(n) ? "round" : /\bc\d|narzo|p\d/.test(n) ? "pill2v" : "pill3v";
    case "motorola":
      return /razr/.test(n) ? "lens2" : /edge/.test(n) ? "pill3v" : "pill2v";
    case "nothing":
      return "lens2";
    case "infinix":
    case "tecno":
      return /hot|smart|spark/.test(n) ? "pill2v" : "rect3";
    case "honor":
    case "huawei":
      return /magic|pura|mate/.test(n) ? "round" : "pill3v";
    case "asus":
      return /rog/.test(n) ? "rect3" : "pill2v";
    case "sony":
      return "lens3";
    default:
      return pro ? "rect3" : "pill2v";
  }
}

// ---- svg helpers ----
const rr = (x, y, w, h, r) =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
// Keep the existing lens housing radius, with the metal edge and reflections inside it.
function lens(cx, cy, r, housing = 1.145) {
  const reflectionX = cx - r * 0.25;
  const reflectionY = cy - r * 0.26;
  return `<circle cx="${cx}" cy="${cy}" r="${r * housing}" fill="#0a0a0c"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#ringEdge)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.975}" fill="url(#ring)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.75}" fill="#070810"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.7}" fill="url(#glass)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.46}" fill="none" stroke="#6877ba" stroke-opacity=".23" stroke-width="${r * 0.025}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.23}" fill="#060815" opacity=".48"/>` +
    `<ellipse cx="${reflectionX}" cy="${reflectionY}" rx="${r * 0.37}" ry="${r * 0.22}" fill="url(#lensRefl)" transform="rotate(-35 ${reflectionX} ${reflectionY})"/>` +
    `<ellipse cx="${cx + r * 0.24}" cy="${cy + r * 0.19}" rx="${r * 0.065}" ry="${r * 0.036}" fill="#dce4ff" opacity=".92"/>`;
}

function cameraDetail(cx, cy, outer, inner, center) {
  return `<circle cx="${cx}" cy="${cy}" r="${outer}" fill="url(#ring)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${inner}" fill="url(#${center})"/>`;
}

const flash = (cx, cy, r, rimScale = 1.3) => cameraDetail(cx, cy, r * rimScale, r, "flashg");
const dot = (cx, cy, r, rimScale = 1.125) => cameraDetail(cx, cy, r * rimScale, r * 0.88, "sensorGlass");
const lidar = (cx, cy, r) => dot(cx, cy, r, 1.09);

function block(x, y, w, h, r, opacity = 0.38) {
  // The shadow is shaded into the existing rounded plate so it stays inside the cutout.
  const d = rr(x, y, w, h, r);
  return `<path d="${d}" fill="url(#island)" fill-opacity="${opacity}" stroke="url(#islandEdge)" stroke-width="1.5"/>` +
    `<path d="${d}" fill="url(#islandShadow)"/>`;
}

// n = number of lenses (1, 2 or 3). Same island position, corner radius, lens size and flash for every Apple model.
const ISLAND = 0.86; // the camera island is a bit smaller than before
const appleSpan = (n) => 0.012 + ISLAND * (n === 3 ? 0.5 : n === 2 ? 0.42 * 1.12 : 0.3); // end of the island, as a share of the body width
function appleCamera(n, x0, y0, bw) {
  const ox = x0 + bw * 0.012;
  const oy = y0 + bw * 0.012;
  const w = bw * ISLAND * (n === 3 ? 0.5 : n === 2 ? 0.42 : 0.3);
  const h = w * (n === 3 ? 1 : n === 2 ? 1.12 : 1);
  let s = block(ox, oy, w, h, w * 0.3, 0.62);
  if (n === 3) {
    const r = w * 0.18;
    s += lens(ox + w * 0.3, oy + h * 0.28, r, 1.05) + lens(ox + w * 0.3, oy + h * 0.72, r, 1.05) + lens(ox + w * 0.7, oy + h * 0.5, r, 1.05);
    s += flash(ox + w * 0.74, oy + h * 0.14, w * 0.05, 1.25) + dot(ox + w * 0.74, oy + h * 0.86, w * 0.05, 1.12);
  } else if (n === 2) {
    const r = w * 0.2;
    s += lens(ox + w * 0.36, oy + h * 0.27, r, 1.05) + lens(ox + w * 0.36, oy + h * 0.73, r, 1.05);
    s += flash(ox + w * 0.8, oy + h * 0.2, w * 0.055, 1.25);
  } else {
    s += lens(ox + w * 0.5, oy + h * 0.5, w * 0.3, 1.05) + flash(ox + w * 0.82, oy + h * 0.17, w * 0.06, 1.25);
  }
  return s;
}
const APPLE_LENSES = { square3: 3, ref3: 3, bar3: 3, square2: 2, pill2v: 2, bar2: 2, single: 1, barSingle: 1 };

// Glass gloss shared by the Back and the Side: soft light from the top-left, a faint band, a little light at the bottom-right
export const GLOSS = [[0, 0.16], [0.3, 0.05], [0.45, 0], [0.6, 0.05], [1, 0.07]]; // [offset, white opacity]
export const GLOSS_STOPS = GLOSS.map(([o, a]) => `<stop offset="${o}" stop-color="#fff" stop-opacity="${a}"/>`).join("");

// Frame thickness as a share of the body width (about 2%), the same on the Back and the Side
export const BORDER = 0.02;

// Shared gradients: lens ring / glass, flash, island, rim, buttons and the glossy sheen over the print area
const DEFS =
  `<defs>` +
  `<linearGradient id="ringEdge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7fbff"/><stop offset=".38" stop-color="#d0d9e8"/><stop offset=".72" stop-color="#858d9e"/><stop offset="1" stop-color="#424a5a"/></linearGradient>` +
  `<linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d2dae6"/><stop offset=".28" stop-color="#a0a9b9"/><stop offset=".52" stop-color="#666f81"/><stop offset=".76" stop-color="#333a49"/><stop offset="1" stop-color="#161b24"/></linearGradient>` +
  `<radialGradient id="lensRefl"><stop offset="0" stop-color="#e6eeff" stop-opacity=".68"/><stop offset=".38" stop-color="#acbfff" stop-opacity=".4"/><stop offset=".74" stop-color="#928af0" stop-opacity=".12"/><stop offset="1" stop-color="#928af0" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="glass" cx=".37" cy=".33" r=".76"><stop offset="0" stop-color="#353263"/><stop offset=".44" stop-color="#202846"/><stop offset=".76" stop-color="#0d1129"/><stop offset="1" stop-color="#05060f"/></radialGradient>` +
  `<radialGradient id="flashg" cx=".38" cy=".32" r=".72"><stop offset="0" stop-color="#fffdf1"/><stop offset=".45" stop-color="#fff1c5"/><stop offset=".8" stop-color="#dbc18b"/><stop offset="1" stop-color="#918165"/></radialGradient>` +
  `<radialGradient id="sensorGlass" cx=".36" cy=".31" r=".73"><stop offset="0" stop-color="#7f83b6"/><stop offset=".34" stop-color="#3e416a"/><stop offset=".74" stop-color="#171a2a"/><stop offset="1" stop-color="#08090e"/></radialGradient>` +
  `<linearGradient id="island" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#484d59"/><stop offset=".45" stop-color="#20232c"/><stop offset="1" stop-color="#111319"/></linearGradient>` +
  `<linearGradient id="islandEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9efff" stop-opacity=".64"/><stop offset=".23" stop-color="#a6b0c4" stop-opacity=".23"/><stop offset=".62" stop-color="#8994aa" stop-opacity=".1"/><stop offset="1" stop-color="#070810" stop-opacity=".7"/></linearGradient>` +
  `<linearGradient id="islandShadow" x1="0" y1="0" x2="0" y2="1"><stop offset=".78" stop-color="#05060a" stop-opacity="0"/><stop offset=".91" stop-color="#05060a" stop-opacity=".08"/><stop offset="1" stop-color="#05060a" stop-opacity=".35"/></linearGradient>` +
  `<linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2a2e"/><stop offset=".3" stop-color="#08080a"/><stop offset=".7" stop-color="#030304"/><stop offset="1" stop-color="#232327"/></linearGradient>` +
  `<linearGradient id="btn" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c1c1f"/><stop offset=".5" stop-color="#0a0a0b"/><stop offset="1" stop-color="#000"/></linearGradient>` +
  `<linearGradient id="gloss" x1="0" y1="0" x2="1" y2="1">${GLOSS_STOPS}</linearGradient>` +
  `</defs>`;

function camera(layout, x0, y0, bw, bh, v) {
  const ox = x0 + bw * (0.06 + v.a * 0.025);
  const oy = y0 + bw * (0.06 + v.b * 0.025);
  const k = 0.94 + v.c * 0.14; // module size variation
  let s = "";
  switch (layout) {
    case "square3": {
      const w = bw * 0.46 * k;
      s += block(ox, oy, w, w, w * 0.26);
      const r = w * 0.185;
      s += lens(ox + w * 0.3, oy + w * 0.3, r) + lens(ox + w * 0.3, oy + w * 0.72, r) + lens(ox + w * 0.72, oy + w * 0.5, r);
      s += flash(ox + w * 0.72, oy + w * 0.17, w * 0.06) + dot(ox + w * 0.72, oy + w * 0.84, w * 0.05);
      break;
    }
    case "square2": {
      const w = bw * 0.38 * k;
      s += block(ox, oy, w, w, w * 0.27);
      const r = w * 0.21;
      s += lens(ox + w * 0.32, oy + w * 0.3, r) + lens(ox + w * 0.68, oy + w * 0.68, r) + flash(ox + w * 0.72, oy + w * 0.27, w * 0.06);
      break;
    }
    case "pill2v": {
      const w = bw * 0.2 * k;
      const h = w * 2.1;
      s += block(ox, oy, w, h, w / 2);
      s += lens(ox + w / 2, oy + h * 0.28, w * 0.34) + lens(ox + w / 2, oy + h * 0.72, w * 0.34);
      s += flash(ox + w * 1.35, oy + h * 0.2, w * 0.11);
      break;
    }
    case "pill3v": {
      const w = bw * 0.21 * k;
      const h = w * 3.1;
      s += block(ox, oy, w, h, w / 2);
      for (let i = 0; i < 3; i++) s += lens(ox + w / 2, oy + h * (0.19 + i * 0.31), w * 0.33);
      s += flash(ox + w * 1.35, oy + h * 0.15, w * 0.11);
      break;
    }
    case "lens3":
    case "lens4": {
      const r = bw * (layout === "lens4" ? 0.062 : 0.068) * k;
      const n = layout === "lens4" ? 4 : 3;
      const gap = r * 2.7;
      for (let i = 0; i < n; i++) s += block(ox + r * 0.1, oy + i * gap, r * 2, r * 2, r) + lens(ox + r * 1.1, oy + r + i * gap, r * 0.92);
      s += flash(ox + r * 3.6, oy + r * 0.6, r * 0.3);
      if (layout === "lens4") s += dot(ox + r * 3.6, oy + r * 3.4, r * 0.25);
      break;
    }
    case "lens2": {
      const r = bw * 0.075 * k;
      s += block(ox, oy, r * 2.1, r * 2.1, r * 1.05) + lens(ox + r * 1.05, oy + r * 1.05, r * 0.92);
      s += block(ox, oy + r * 2.7, r * 2.1, r * 2.1, r * 1.05) + lens(ox + r * 1.05, oy + r * 3.75, r * 0.92);
      s += flash(ox + r * 3.2, oy + r * 0.7, r * 0.28);
      break;
    }
    case "round": {
      const d = bw * 0.5 * k;
      const r = d * 0.17;
      s += lens(ox + d * 0.34, oy + d * 0.34, r) + lens(ox + d * 0.34, oy + d * 0.72, r) + lens(ox + d * 0.7, oy + d * 0.53, r);
      s += flash(ox + d * 0.74, oy + d * 0.2, d * 0.05);
      break;
    }
    case "rect3": {
      const w = bw * 0.5 * k;
      const h = w * 0.92;
      s += block(ox, oy, w, h, w * 0.14);
      const r = w * 0.17;
      s += lens(ox + w * 0.27, oy + h * 0.28, r) + lens(ox + w * 0.27, oy + h * 0.72, r) + lens(ox + w * 0.68, oy + h * 0.5, r);
      s += flash(ox + w * 0.82, oy + h * 0.16, w * 0.05);
      break;
    }
    case "square4": {
      // rounded square island with a 2x2 lens grid (Xiaomi / Poco / Infinix style)
      const w = bw * 0.44 * k;
      s += block(ox, oy, w, w, w * 0.2);
      const r = w * 0.17;
      s += lens(ox + w * 0.3, oy + w * 0.3, r) + lens(ox + w * 0.7, oy + w * 0.3, r) + lens(ox + w * 0.3, oy + w * 0.7, r) + lens(ox + w * 0.7, oy + w * 0.7, r);
      s += flash(ox + w * 0.5, oy + w * 0.5, w * 0.04);
      break;
    }
    case "bar": {
      // full-width camera bar (Pixel style)
      const h = bw * 0.21 * k;
      const y = y0 + bh * (0.12 + v.b * 0.03);
      const w = bw * 0.5;
      const x = x0 + bw * 0.12;
      s += block(x, y + h * 0.12, w, h * 0.76, h * 0.38);
      s += lens(x + w * 0.22, y + h / 2, h * 0.3) + lens(x + w * 0.58, y + h / 2, h * 0.3);
      s += flash(x + w * 0.88, y + h / 2, h * 0.09);
      break;
    }
    case "ref3": {
      // Pro camera plate (Custom Chics reference): flat black, full inner width, 3 lenses + flash, mic, LiDAR
      const w = bw;
      const h = bw * 0.554;
      const t = v.t;
      const X = x0 - t, Y = y0 - t, W = bw + 2 * t, Hh = h + t;
      const ro = v.r; // outer body radius, so the plate merges into the rim with no gap or border line
      const rb = bw * 0.1;
      const r = w * 0.108;
      s += lens(x0 + w * 0.19, y0 + h * 0.27, r) + lens(x0 + w * 0.19, y0 + h * 0.73, r) + lens(x0 + w * 0.46, y0 + h * 0.5, r);
      s += flash(x0 + w * 0.84, y0 + h * 0.26, w * 0.04) + dot(x0 + w * 0.84, y0 + h * 0.52, w * 0.018) + lidar(x0 + w * 0.84, y0 + h * 0.77, w * 0.05);
      break;
    }
    case "bar2":
    case "bar3": {
      // full-width camera plateau across the top (iPhone 17 / 18 style)
      const three = layout === "bar3";
      const h = bw * (three ? 0.62 : 0.46) * k;
      const ri = Math.max(8, bw * 0.15 - bw * 0.036);
      const x = x0;
      const y = y0;
      if (three) {
        const r = bw * 0.112;
        s += lens(x + bw * 0.2, y + h * 0.3, r) + lens(x + bw * 0.2, y + h * 0.74, r) + lens(x + bw * 0.5, y + h * 0.52, r);
        s += flash(x + bw * 0.78, y + h * 0.3, bw * 0.03) + dot(x + bw * 0.78, y + h * 0.52, bw * 0.02) + dot(x + bw * 0.78, y + h * 0.72, bw * 0.025);
      } else {
        const r = bw * 0.108;
        s += lens(x + bw * 0.2, y + h * 0.5, r) + lens(x + bw * 0.46, y + h * 0.5, r);
        s += flash(x + bw * 0.78, y + h * 0.35, bw * 0.03) + dot(x + bw * 0.78, y + h * 0.66, bw * 0.022);
      }
      break;
    }
    case "barSingle": {
      const h = bw * 0.3 * k;
      const ri = Math.max(8, bw * 0.15 - bw * 0.036);
      s += lens(x0 + bw * 0.22, y0 + h * 0.52, h * 0.3) + flash(x0 + bw * 0.78, y0 + h * 0.4, bw * 0.03);
      break;
    }
    case "single":
    default: {
      const r = bw * 0.1 * k;
      s += block(ox, oy, r * 2.4, r * 2.4, r * 0.9) + lens(ox + r * 1.2, oy + r * 1.2, r * 0.95);
      s += flash(ox + r * 3.1, oy + r * 0.6, r * 0.2);
    }
  }
  return s;
}

// Button positions as fractions of the body height: [{ side: "L" | "R", top, len }]. Used by the Back template and the Side view.
function buttonSpec(brand, name, d) {
  const n = name.toLowerCase();
  const sh = (d - 0.5) * 0.03;
  if (brand === "apple") {
    return [
      { side: "L", top: 0.125, len: 0.03 }, // mute switch
      { side: "L", top: 0.19, len: 0.075 }, // volume up
      { side: "L", top: 0.285, len: 0.075 }, // volume down
      { side: "R", top: 0.24, len: 0.1 }, // power
    ];
  }
  const rocker = brand === "google-pixel" ? 0.3 : 0.2;
  const list = [
    { side: "R", top: rocker + sh, len: 0.075 },
    { side: "R", top: rocker + 0.09 + sh, len: 0.075 },
    { side: "R", top: rocker + 0.23 + sh, len: 0.08 },
  ];
  if (/fold|flip|razr|nothing/.test(n)) list.push({ side: "L", top: 0.2 + sh, len: 0.05 });
  return list;
}

function buttons(brand, name, x0, y0, bw, bh, v) {
  // flush black bump, like a case's button cover
  return buttonSpec(brand, name, v.d)
    .map(({ side, top, len }) => {
      const x = side === "L" ? x0 - 13 : x0 + bw - 7;
      return `<rect x="${x}" y="${y0 + bh * top}" width="20" height="${bh * len}" rx="7" fill="url(#btn)" stroke="#1d1d20" stroke-width="1.5"/>`;
    })
    .join("");
}

// Camera island extent on the back, as fractions of the body width: where it starts (from the top) and how long it is
const CAMERA_SPAN = {
  square3: [0.07, 0.46], square2: [0.07, 0.38], pill2v: [0.07, 0.42], pill3v: [0.07, 0.65], lens3: [0.07, 0.5], lens4: [0.07, 0.62],
  lens2: [0.07, 0.36], round: [0.07, 0.45], rect3: [0.07, 0.46], square4: [0.07, 0.44], bar: [0.12, 0.21], ref3: [0, 0.554],
  bar2: [0, 0.46], bar3: [0, 0.62], barSingle: [0, 0.3], single: [0.07, 0.24],
};

// Everything the Side view needs, from the same rules as the Back template (size, buttons, camera island)
export function sideSpec(modelId) {
  const label = modelLabel(modelId);
  const brand = brandOfModel(modelId)?.id || "";
  const { ratio, h } = bodySize(brand, label, modelId);
  const layout = pickLayout(brand, label);
  const apple = brand === "apple";
  const [top, len] = apple ? [0.012, appleSpan(APPLE_LENSES[layout] || 2) - 0.012] : CAMERA_SPAN[layout] || [0.07, 0.4];
  const bw = W - M * 2;
  const bh = Math.round(bw / ratio);
  return {
    brand,
    width: W,
    height: bh + M * 2, // same canvas size as the Back template
    margin: M,
    length: bh,
    thickness: (bh * thicknessMm(brand, label)) / h, // real thickness at the same scale as the height
    border: bw * BORDER, // thickness of the black rim, same as the Back template (t in buildTemplateSvg)
    buttons: buttonSpec(brand, label, rnd(modelId, "d")),
    cameraTop: top * ratio, // fractions of the body height
    cameraLen: len * ratio,
    cameraRaise: apple ? 0.3 : 0.26, // how far the island sticks out, as a share of the thickness
  };
}

// Radius of the body corners (% of width) by brand
const radiusOf = (brand, n) => (brand === "apple" ? 0.14 : brand === "samsung" && /ultra/.test(n) ? 0.085 : brand === "google-pixel" ? 0.12 : 0.11 + 0.01);

export function buildTemplateSvg(modelId, scale = 1) {
  const label = modelLabel(modelId);
  const brand = brandOfModel(modelId)?.id || "";
  const { ratio } = bodySize(brand, label, modelId);
  const bw = W - M * 2;
  const bh = Math.round(bw / ratio);
  const H = bh + M * 2;
  const x0 = M;
  const y0 = M;
  const v = { t: 0, r: 0, a: rnd(modelId, "a"), b: rnd(modelId, "b"), c: rnd(modelId, "c"), d: rnd(modelId, "d") };
  const r = bw * radiusOf(brand, label.toLowerCase());
  const apple = brand === "apple";
  const t = bw * BORDER; // frame thickness
  v.t = t;
  v.r = r;
  const layout = pickLayout(brand, label);
  const ir = Math.max(8, r - t);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * scale}" height="${H * scale}" viewBox="0 0 ${W} ${H}">` + DEFS +
    buttons(brand, label, x0, y0, bw, bh, v) +
    // thick rim with a lit bevel
    `<path fill="${apple ? "#050506" : "url(#rim)"}" fill-rule="evenodd" d="${rr(x0, y0, bw, bh, r)}${rr(x0 + t, y0 + t, bw - 2 * t, bh - 2 * t, ir)}"/>` +
    `<path d="${rr(x0 + 2, y0 + 2, bw - 4, bh - 4, r - 2)}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>` +
    (apple ? appleCamera(APPLE_LENSES[layout] || 2, x0 + t, y0 + t, bw - 2 * t) : camera(layout, x0 + t, y0 + t, bw - 2 * t, bh - 2 * t, v)) +
    // glass gloss over the whole case (design, rim and camera), nearly transparent so the artwork stays clear
    `<path d="${rr(x0, y0, bw, bh, r)}" fill="url(#gloss)"/>` +
    `</svg>`;
}

const cache = new Map();
const templateUrl = (modelId, scale) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildTemplateSvg(modelId, scale))}`;

// data: url (svg) for any model id; same value every time
export function generatedTemplate(modelId) {
  if (!modelId) return null;
  if (!cache.has(modelId)) cache.set(modelId, templateUrl(modelId));
  return cache.get(modelId);
}

// PNG File of the generated template, ready for saveTemplate(modelId, file)
export function generatedTemplateFile(modelId) {
  const scale = 2;
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      // Rasterize at 2x before filtering back to the original template's pixel dimensions.
      const hiRes = document.createElement("canvas");
      hiRes.width = img.naturalWidth;
      hiRes.height = img.naturalHeight;
      hiRes.getContext("2d").drawImage(img, 0, 0);

      const c = document.createElement("canvas");
      c.width = hiRes.width / scale;
      c.height = hiRes.height / scale;
      const ctx = c.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(hiRes, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? resolve(new File([b], `${modelId}.png`, { type: "image/png" })) : reject(new Error("Could not create the template"))), "image/png");
    };
    img.onerror = () => reject(new Error("Could not create the template"));
    img.src = modelId ? templateUrl(modelId, scale) : "";
  });
}
