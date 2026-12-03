import { useId, useState } from "react";
import { Case } from "./CaseArt.jsx";
import { cloudinaryUrl } from "../utils/cloudinaryUrl.js";

// Fallback artwork per variant, built from the generated case designs
function Placeholder({ variant, design, hue, name, device, designs = [], color = "#4A0E1E" }) {
  const gid = useId().replace(/:/g, "");

  // 3 cases side by side (Deal Of The Week)
  if (variant === "bundle") {
    return (
      <svg viewBox="0 0 360 280" className="h-full w-full bg-rose-50" preserveAspectRatio="xMidYMid meet">
        {designs.map((d, i) => (
          <Case key={i} design={d.design} hue={d.hue} transform={`translate(${20 + i * 112} 34) scale(0.88)`} />
        ))}
      </svg>
    );
  }
  // 4 phones in a slight fan (Customise banner)
  if (variant === "fan") {
    const angles = [-15, -5, 5, 15];
    return (
      <svg viewBox="0 0 520 340" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
        {designs.slice(0, 4).map((d, i) => (
          <Case
            key={i}
            design={d.design}
            transform={`translate(${130 + i * 87} 330) rotate(${angles[i]}) translate(-54 -216) scale(0.9)`}
          />
        ))}
      </svg>
    );
  }
  // slider banner: gradient + cases on both edges, centre kept free for text
  if (variant === "wide") {
    const xs = [40, 190, 870, 1020];
    return (
      <svg viewBox="0 0 1200 420" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={`${gid}w`} x1="0" x2="1">
            <stop offset="0" stopColor={color} />
            <stop offset="1" stopColor="#111827" />
          </linearGradient>
        </defs>
        <rect width="1200" height="420" fill={`url(#${gid}w)`} />
        {designs.slice(0, 4).map((d, i) => (
          <Case key={i} design={d.design} transform={`translate(${xs[i]} ${70 + (i % 2) * 26}) scale(1.25) rotate(${i < 2 ? -6 : 6} 60 120)`} />
        ))}
      </svg>
    );
  }
  // hero: illustrated phone with a case on the right
  if (variant === "hero") {
    return (
      <svg viewBox="0 0 700 480" className="h-full w-full" preserveAspectRatio="xMaxYMid meet">
        <circle cx="500" cy="250" r="190" fill="#F5B33540" />
        <Case design="golden-mandala" transform="translate(410 70) scale(1.55) rotate(-8 60 120)" />
      </svg>
    );
  }
  // default: one case
  return (
    <svg viewBox="0 0 160 280" className="h-full w-full bg-gray-100" preserveAspectRatio="xMidYMid meet">
      <ellipse cx="80" cy="268" rx="46" ry="5" fill="#00000022" />
      <Case design={design} hue={hue} name={name} device={device} transform="translate(20 14)" />
    </svg>
  );
}

/**
 * Lazy image with a gray skeleton while loading. If the file is missing,
 * a generated mockup is shown instead. Put `group` on the parent card for the hover zoom.
 */
// width = Cloudinary width (400 card, 800 popup, 1600 banner). eager = first-screen picture (everything else loads lazily).
export default function SmartImage({ src, fallbacks = [], alt = "", variant = "case", design, hue, name, device, designs, color, className = "", imgClass = "", width = 400, eager = false }) {
  // Try src first, then each fallback file, then the generated mockup
  const sources = [src, ...fallbacks].filter(Boolean).map((u) => cloudinaryUrl(u, width));
  const [idx, setIdx] = useState(0);
  const [status, setStatus] = useState(sources.length ? "loading" : "error");
  const zoom = "transition-transform duration-300 group-hover:scale-105";
  // Product pictures are always shown whole (never cropped at the top or bottom); PNG cut-outs get a little padding.
  // Other variants (banners, bundles) still fill their box.
  const fit = variant === "product" ? "object-contain"
    : variant === "case" ? (sources[idx]?.endsWith(".png") ? "object-contain p-3" : "object-contain")
    : "object-cover";

  const onError = () => {
    if (idx + 1 < sources.length) {
      setIdx(idx + 1);
      setStatus("loading");
    } else setStatus("error");
  };

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {status === "loading" && <div className="absolute inset-0 animate-pulse bg-gray-200" />}
      {status === "error" ? (
        <div className={`h-full w-full ${zoom}`}>
          {variant === "product" ? <div role="img" aria-label={alt || undefined} className="h-full w-full bg-gray-100" />
            : <Placeholder variant={variant} design={design} hue={hue} name={name} device={device} designs={designs} color={color} />}
        </div>
      ) : (
        <img
          src={sources[idx]}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={eager ? "high" : undefined}
          onLoad={() => setStatus("loaded")}
          onError={onError}
          className={`h-full w-full ${fit} ${imgClass} ${zoom} ${status === "loading" ? "opacity-0" : "opacity-100"}`}
        />
      )}
    </div>
  );
}
