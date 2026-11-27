import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import SmartImage from "./SmartImage.jsx";
import { cloudinaryUrl } from "../utils/cloudinaryUrl.js";
import { useLanguage } from "../context/LanguageContext.jsx";

// Slides come from the API ({ _id, image: { url }, heading, label, buttonText }) or from the
// default list ({ id, image, title, label }). Both are turned into one shape here.
const normalize = (s) =>
  s._id
    ? { key: s._id, uploaded: true, src: s.image?.url, title: s.heading, label: s.label, button: s.buttonText }
    : { key: s.id, src: s.image, title: s.title, label: s.label, button: "Shop Now", color: s.color, designs: s.designs };

// Auto-sliding fade carousel: 3s interval, pauses on hover. loading = skeleton.
export default function BannerSlider({ slides: raw, loading = false }) {
  const { t } = useLanguage();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const slides = raw.map(normalize);

  const next = () => setIndex((i) => (i + 1) % slides.length);
  const prev = () => setIndex((i) => (i - 1 + slides.length) % slides.length);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % slides.length), 3000);
    return () => clearInterval(timer); // cleanup on pause/unmount
  }, [paused, slides.length]);

  if (loading) return <div className="skeleton my-8 aspect-[16/9] w-full md:aspect-[1920/700]" aria-hidden="true" />;
  if (!slides.length) return null;

  const arrow = "absolute top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/80 p-2 text-maroon hover:bg-white";

  return (
    <section
      className="relative my-8 aspect-[16/9] overflow-hidden bg-black md:aspect-[1920/700]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {slides.map((s, i) => (
        <div
          key={s.key}
          className={`absolute inset-0 transition-all duration-700 ease-in-out ${
            i === index ? "translate-x-0 opacity-100" : "translate-x-6 opacity-0"
          }`}
          aria-hidden={i !== index}
        >
          {s.uploaded ? (
            // uploaded pictures are shown whole (no cropping)
            <img src={cloudinaryUrl(s.src, 1600)} alt={s.title} width={1920} height={700} loading="lazy" decoding="async" className="h-full w-full object-contain" />
          ) : (
            <SmartImage src={s.src} alt={s.title} variant="wide" color={s.color} designs={s.designs} width={1600} className="h-full w-full" />
          )}
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 px-4 text-center text-white">
            {s.label && <span className="mb-2 text-xs font-bold tracking-widest text-gold md:text-sm">{s.label}</span>}
            <h2 className="text-3xl font-extrabold md:text-6xl">{s.title}</h2>
            {/* display only: does nothing on click */}
            {s.button && (
              <button type="button" className="mt-5 rounded border-2 border-gold px-8 py-2 font-semibold text-white transition-colors hover:bg-gold hover:text-black">
                {t(s.button)}
              </button>
            )}
          </div>
        </div>
      ))}

      <button aria-label={t("Previous slide")} onClick={prev} className={`${arrow} left-3`}>
        <ChevronLeft size={22} />
      </button>
      <button aria-label={t("Next slide")} onClick={next} className={`${arrow} right-3`}>
        <ChevronRight size={22} />
      </button>

      <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 gap-2">
        {slides.map((s, i) => (
          <button
            key={s.key}
            aria-label={t("Go to slide {n}", { n: i + 1 })}
            onClick={() => setIndex(i)}
            className={`h-2.5 rounded-full transition-all ${i === index ? "w-6 bg-gold" : "w-2.5 bg-white/70"}`}
          />
        ))}
      </div>
    </section>
  );
}
