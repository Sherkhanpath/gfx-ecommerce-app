// Local mock data (frontend only).
// Drop real images at the same paths (/public/images/...) to replace the generated mockups.
// `design` / `designs` only pick the generated fallback artwork (see components/CaseArt.jsx).

export const formatPrice = (n) =>
  "Rs. " + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Covers that fit the selected device (bundles only show for their own iPhone model)
export const productsForDevice = (device, list = []) =>
  device ? list.filter((p) => p.brands.includes(device.brand) && (!p.model || p.model === device.model)) : list;

export const bannerSlides = [
  {
    id: "cute",
    label: "GRAB THE DEAL",
    title: "Cutest Collection",
    image: "/images/slider-cute.jpg",
    color: "#db2777",
    designs: [{ design: "pink-ribbons" }, { design: "kawaii-name" }, { design: "floral" }, { design: "rose-gold" }],
  },
  {
    id: "anime",
    label: "CHECKOUT THE GOAT",
    title: "Anime Collection",
    image: "/images/slider-anime.jpg",
    color: "#4338ca",
    designs: [{ design: "samurai-girl" }, { design: "astronaut-galaxy" }, { design: "gold-lion" }, { design: "samurai-girl", hue: 200 }],
  },
  {
    id: "trending",
    label: "MOST TRENDING",
    title: "Trending Designs",
    image: "/images/slider-trending.jpg",
    color: "#0f766e",
    designs: [{ design: "never-give-up" }, { design: "no-bad-vibes" }, { design: "horn-ok" }, { design: "stay-humble" }],
  },
];

