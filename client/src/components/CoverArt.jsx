import { useEffect, useState } from "react";
import { API_URL } from "../config/api.js";
import { findArtworkBox } from "../data/artworkBox.js";
import { cloudinaryUrl } from "../utils/cloudinaryUrl.js";

// width / height of each template file, kept so a card does not change shape while its template loads
const ratioCache = new Map();

// Relative paths get the API origin
const absolute = (url) => {
  if (!url || /^(https?:|data:|blob:)/.test(url)) return url || "";
  return new URL(url, new URL(API_URL).origin).href;
};

// Builds a mask from the template: everything outside the phone outline (found by flood fill from the
// image edges through transparent pixels) is cut away, so the design never shows past the rounded corners.
// Returns "" until ready, or when the browser blocks reading the image (then the design is not masked).
export function useOutlineMask(template) {
  const [mask, setMask] = useState("");
  useEffect(() => {
    setMask("");
    if (!template) return;
    let live = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const scale = Math.min(1, 500 / img.naturalWidth);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h);
        const px = data.data;
        const outside = new Uint8Array(w * h);
        const stack = [];
        const seed = (x, y) => {
          const i = y * w + x;
          if (!outside[i] && px[i * 4 + 3] < 30) (outside[i] = 1, stack.push(i)); // only (nearly) fully transparent pixels let the outside in: a rim that is a little see-through must still be a wall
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
        // Safety: if "outside" swallowed most of the picture the outline has a gap, so do not mask at all
        // (the template frame is drawn over the design anyway) instead of hiding the whole design
        let out = 0;
        for (let i = 0; i < w * h; i++) out += outside[i];
        if (out > w * h * 0.6) return;
        // Mask alpha: 0 outside the phone, 255 everywhere else
        for (let i = 0; i < w * h; i++) {
          px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 0;
          px[i * 4 + 3] = outside[i] ? 0 : 255;
        }
        ctx.putImageData(data, 0, 0);
        if (live) setMask(c.toDataURL("image/png"));
      } catch {
        /* canvas blocked: show the design unmasked */
      }
    };
    img.src = cloudinaryUrl(template, 400);
    return () => {
      live = false;
    };
  }, [template]);
  return mask;
}

// Looks at the cover picture once: when it is a product photo (white margin, case with a black rim) this gives
// the artwork area { box: {x, y, w, h} as fractions, nw, nh: natural size }. null = use the picture as it is
// (flat artwork, still loading, or the browser blocked reading it).
function useArtworkBox(src) {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    setInfo(null);
    if (!src) return;
    let live = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const scale = Math.min(1, 300 / img.naturalWidth);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const box = findArtworkBox(ctx.getImageData(0, 0, w, h).data, w, h);
        if (live && box) setInfo({ box, nw: img.naturalWidth, nh: img.naturalHeight });
      } catch {
        /* canvas blocked: show the picture unchanged */
      }
    };
    img.src = src;
    return () => {
      live = false;
    };
  }, [src]);
  return info;
}

// CSS for the design image so that only the artwork area fills the phone (like object-fit: cover on the box).
// The phone box is 1 wide and 1 / ratio high; sizes and offsets are in percent of that box.
function fitStyle({ box, nw, nh }, ratio) {
  const boxW = box.w * nw;
  const boxH = box.h * nh;
  const H = 1 / ratio;
  const s = Math.max(1 / boxW, H / boxH); // scale so the artwork covers the whole box
  const left = (1 - boxW * s) / 2 - box.x * nw * s;
  const top = (H - boxH * s) / 2 - box.y * nh * s;
  return { position: "absolute", maxWidth: "none", left: `${left * 100}%`, top: `${(top / H) * 100}%`, width: `${nw * s * 100}%`, height: `${((nh * s) / H) * 100}%` };
}

// width / height of the template file (0.5 until it is loaded)
function useTemplateRatio(template) {
  const [ratio, setRatio] = useState(0.5);
  useEffect(() => {
    if (!template) return;
    let live = true;
    const img = new Image();
    img.onload = () => live && img.naturalHeight && setRatio(img.naturalWidth / img.naturalHeight);
    img.src = template;
    return () => {
      live = false;
    };
  }, [template]);
  return ratio;
}

// Side buttons: [side, top %, height %] of the phone height. Drawn behind the phone, outside its clipped box.
const BUTTONS = [
  ["left", 13, 3], // mute switch
  ["left", 19, 6], // volume up
  ["left", 26, 6], // volume down
  ["right", 24, 9], // power
];

// User-side cover: exactly what the admin preview shows (the design inside the uploaded template,
// no extra frame, shadow, buttons, cropping or resizing of the template).
// `frame` (width / height, e.g. 3 / 4) puts the phone inside a fixed-size box, centred and never cropped,
// so every card / popup has the same picture size whatever the template's own proportions.
export function CoverPhoto({ image, template, mask, frame, width, artworkFit }) {
  return <CoverArt image={image} template={template} mask={mask} frame={frame} width={width} artworkFit={artworkFit} />;
}

// The cover picture: artwork under, the model's template PNG on top (frame + camera cutout).
// Without a template only the artwork is shown. `mask` comes from useOutlineMask(template).
// width = Cloudinary width of the pictures (400 card, 800 popup)
export default function CoverArt({ image, template, mask, frame, width = 400, artworkFit = "cover" }) {
  const tplSrc = template ? cloudinaryUrl(template, width) : "";
  const [ratio, setRatio] = useState(ratioCache.get(tplSrc) ?? 0.5); // width / height, taken from the template

  // Box ratio follows the template file
  useEffect(() => {
    if (!tplSrc) return;
    if (ratioCache.has(tplSrc)) return setRatio(ratioCache.get(tplSrc));
    let live = true;
    const img = new Image();
    img.onload = () => {
      if (!img.naturalHeight) return;
      ratioCache.set(tplSrc, img.naturalWidth / img.naturalHeight);
      live && setRatio(img.naturalWidth / img.naturalHeight);
    };
    img.src = tplSrc;
    return () => {
      live = false;
    };
  }, [tplSrc]);

  const src = cloudinaryUrl(absolute(image), width);
  const h = Math.round(width / (template ? ratio : frame || 1)); // intrinsic size for the browser (no layout jump)
  // No template yet: the image alone in a rounded card
  if (!template) {
    return <img src={src} alt="" width={width} height={h} loading="lazy" decoding="async" draggable={false} className={frame ? "h-full w-full rounded-2xl object-cover" : "aspect-square w-full rounded-2xl object-cover"} style={frame ? { aspectRatio: frame } : undefined} />;
  }

  // Fixed frame: the phone is scaled to fit inside it (contain) and centred
  const boxFit = frame ? (ratio >= frame ? { width: "100%" } : { height: "100%" }) : { width: "100%" };

  // Shown exactly as uploaded: the template's own frame and buttons, nothing drawn on top
  return (
    <div className={frame ? "relative w-full" : "w-full"} style={frame ? { aspectRatio: frame } : undefined}>
      <div className={frame ? "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" : "relative w-full"} style={{ aspectRatio: ratio, ...boxFit }}>
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={src}
            alt=""
            width={width}
            height={h}
            loading="lazy"
            decoding="async"
            draggable={false}
            className={`absolute inset-0 h-full w-full ${artworkFit === "contain" ? "object-contain" : "object-cover"}`}
            style={mask ? { WebkitMaskImage: `url(${mask})`, maskImage: `url(${mask})`, WebkitMaskSize: "100% 100%", maskSize: "100% 100%" } : undefined}
          />
          <img src={tplSrc} alt="" width={width} height={h} loading="lazy" decoding="async" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-fill" />
        </div>
      </div>
    </div>
  );
}
