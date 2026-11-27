import { Upload, Sparkles, ShieldCheck, Camera } from "lucide-react";
import SmartImage from "./SmartImage.jsx";
import { cloudinaryUrl } from "../utils/cloudinaryUrl.js";
import { useLanguage } from "../context/LanguageContext.jsx";

const features = [
  { icon: Upload, text: "Upload Your Image" },
  { icon: Sparkles, text: "We design it for you" },
  { icon: ShieldCheck, text: "Premium Quality" },
];

// Coded "Customise Your Phone Case" section, used when no customise banner is uploaded (or the API fails)
function DefaultCustomise() {
  const { t } = useLanguage();
  return (
    <section className="my-8 bg-gradient-to-r from-black via-[#1a1405] to-[#7a5c10] text-white">
      <div className="mx-auto grid max-w-7xl items-center gap-6 px-6 pt-10 md:grid-cols-2 md:px-10">
        {/* left: copy */}
        <div>
          <p className="font-script text-5xl text-gold md:text-6xl">{t("Customise")}</p>
          <h2 className="text-4xl font-extrabold leading-tight md:text-5xl">{t("Your Phone Case")}</h2>
          <span className="mt-4 inline-block rounded-full bg-gold px-4 py-1 text-xs font-bold tracking-wider text-maroon">
            {t("PREMIUM 2D METAL CASE")}
          </span>

          <div className="mt-6 grid grid-cols-3 gap-3">
            {features.map(({ icon: Icon, text }) => (
              <div key={text} className="flex flex-col items-center text-center text-xs font-medium md:text-sm">
                <span className="mb-2 rounded-full bg-white/15 p-3 text-gold">
                  <Icon size={22} />
                </span>
                {t(text)}
              </div>
            ))}
          </div>

          {/* does nothing on click */}
          <button className="mt-8 rounded-full bg-gray-900 px-8 py-3 font-semibold hover:bg-black">{t("Get Started")}</button>
        </div>

        {/* right: image + camera callout */}
        <div className="relative h-72 md:h-96">
          <SmartImage
            src="/images/customise-banner.jpg"
            alt={t("Personalised phone cases")}
            variant="fan"
            designs={[{ design: "pink-ribbons" }, { design: "golden-mandala" }, { design: "game-day" }, { design: "astronaut-galaxy" }]}
            width={1600}
            className="h-full w-full"
          />
          <div className="absolute bottom-3 right-0 flex max-w-[15rem] items-start gap-2 rounded-xl bg-white/95 p-3 text-xs text-gray-800 shadow-lg">
            <Camera size={20} className="mt-0.5 shrink-0 text-diwali" />
            <p>
              <b>{t("Precise Camera Cutouts")}</b> – {t("Perfectly Designed for Lens, Flash & Sensors")}
            </p>
          </div>
        </div>
      </div>

      <p className="bg-black/30 py-3 text-center text-xs font-semibold tracking-wider md:text-sm">
        {t("Slim Fit Design | Lightweight | Durable | Perfect Grip")}
      </p>
    </section>
  );
}

// image = uploaded customise banner URL (optional). loading = skeleton while the API answers.
// An uploaded banner is only the picture: no text, button, overlay or click action.
export default function CustomiseBanner({ image, loading = false }) {
  if (loading) return <div className="skeleton my-8 aspect-[1920/800] w-full" aria-hidden="true" />;
  if (!image) return <DefaultCustomise />;
  return (
    <section className="my-8">
      <img src={cloudinaryUrl(image, 1600)} alt="" width={1920} height={800} loading="lazy" decoding="async" draggable="false" className="block h-auto w-full select-none" />
    </section>
  );
}
