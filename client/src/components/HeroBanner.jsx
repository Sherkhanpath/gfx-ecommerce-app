import SmartImage from "./SmartImage.jsx";
import { cloudinaryUrl } from "../utils/cloudinaryUrl.js";
import { useLanguage } from "../context/LanguageContext.jsx";

// Small decorative diya (oil lamp) with flame
function Diya({ className = "" }) {
  return (
    <svg viewBox="0 0 80 60" className={className} aria-hidden="true">
      <path d="M40 2 C48 14 48 22 40 28 C32 22 32 14 40 2Z" fill="#F5B335" />
      <path d="M40 10 C44 16 44 20 40 24 C36 20 36 16 40 10Z" fill="#fff3c4" />
      <path d="M6 32 H74 C72 48 58 56 40 56 C22 56 8 48 6 32Z" fill="#B8860B" stroke="#F5B335" strokeWidth="2" />
    </svg>
  );
}

// Simple rangoli: rotated petals around a centre
function Rangoli({ className = "" }) {
  return (
    <svg viewBox="-50 -50 100 100" className={className} aria-hidden="true">
      {Array.from({ length: 12 }).map((_, i) => (
        <ellipse key={i} cx="0" cy="-30" rx="7" ry="16" fill={i % 2 ? "#F5B335" : "#8a6a12"} opacity="0.85" transform={`rotate(${i * 30})`} />
      ))}
      <circle r="16" fill="#B8860B" stroke="#F5B335" strokeWidth="3" />
      <circle r="6" fill="#fff3c4" />
    </svg>
  );
}

// Wavy gold ribbon across the banner
function Ribbon({ className = "" }) {
  return (
    <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d="M0 60 C150 0 300 120 450 60 S750 0 900 60 S1100 110 1200 50" fill="none" stroke="#F5B335" strokeWidth="14" strokeLinecap="round" opacity="0.9" />
      <path d="M0 80 C150 20 300 140 450 80 S750 20 900 80 S1100 130 1200 70" fill="none" stroke="#fde08a" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

// Coded Diwali banner, used when the admin has not uploaded a top banner (or the API fails)
function DefaultHero() {
  const { t } = useLanguage();
  return (
    <section className="relative overflow-hidden bg-gradient-to-r from-black via-[#1a1405] to-[#7a5c10] text-white">
      {/* full-bleed hero image (woman sits on the right, left side is empty for text) */}
      <div className="animate-fade-in-right absolute inset-0">
        <SmartImage src="/images/hero-diwali.jpg" alt={t("Diwali offer")} variant="hero" width={1600} eager className="h-full w-full" imgClass="object-right" />
        <div className="absolute inset-0 bg-gradient-to-r from-maroon/60 via-transparent to-transparent md:from-transparent" />
      </div>
      <Ribbon className="pointer-events-none absolute -top-4 left-0 h-16 w-full" />
      <Ribbon className="pointer-events-none absolute -bottom-4 left-0 h-16 w-full rotate-180" />
      {/* dotted border */}
      <div className="pointer-events-none absolute inset-3 rounded-2xl border-2 border-dotted border-gold/80" />
      <Rangoli className="absolute -left-10 top-1/2 hidden h-48 w-48 -translate-y-1/2 opacity-60 md:block" />
      <Diya className="absolute bottom-6 left-6 h-10 w-14 md:h-14 md:w-20" />
      <Diya className="absolute right-6 top-8 hidden h-12 w-16 md:block" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-4 px-6 py-14 md:grid-cols-2 md:px-10">
        {/* text */}
        <div className="animate-fade-in-left text-center md:text-left">
          <p className="text-lg font-extrabold tracking-wide text-gold md:text-2xl">{t("DIWALI SALE IS HERE")}</p>
          <p className="mt-2 text-sm font-semibold md:text-lg">{t("BUY 2 OR MORE & GET")}</p>
          <p className="my-1 text-5xl font-extrabold leading-none text-white drop-shadow-lg sm:text-6xl lg:text-8xl">
            ₹200 <span className="text-gold">{t("FLAT OFF")}</span>
          </p>
          <p className="mt-4 text-xs font-semibold tracking-widest md:text-sm">
            {t("MORE COVERS | MORE VIBES | FESTIVE READY")}
          </p>
        </div>

        {/* right column kept empty so the woman in the background image shows */}
        <div className="hidden h-96 md:block" />
      </div>
    </section>
  );
}

// image = uploaded banner URL (optional). loading = show a skeleton while the API answers.
export default function HeroBanner({ image, loading = false }) {
  const { t } = useLanguage();
  if (loading) return <div className="skeleton aspect-[1920/400] w-full" aria-hidden="true" />;
  if (!image) return <DefaultHero />;
  return (
    <section>
      {/* whole picture at full width, no side space (upload a wide 1920 x 400 image to keep it compact) */}
      {/* first screen: loads at once, with its size known so nothing jumps */}
      <img src={cloudinaryUrl(image, 1600)} alt={t("Sale banner")} width={1920} height={400} loading="eager" decoding="async" fetchPriority="high" className="block h-auto w-full" />
    </section>
  );
}
