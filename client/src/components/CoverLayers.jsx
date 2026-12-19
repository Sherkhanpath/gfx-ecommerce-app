import { useLanguage } from "../context/LanguageContext.jsx";

const image = `${import.meta.env.BASE_URL}images/case-layers-white.png`;

export default function CoverLayers() {
  const { t } = useLanguage();

  return (
    <section aria-label={t("Layers of your case")} className="py-8 sm:py-10">
      <figure className="mx-auto w-full max-w-xl">
        <img
          src={image}
          alt={t("A printed metal plate, protective inner layer, and TPU rubber bumper shown as three separate case layers")}
          width={1254}
          height={1254}
          className="block h-auto w-full"
          loading="lazy"
          decoding="async"
        />
        <figcaption className="mt-3 text-center text-sm leading-6 text-gray-600 sm:text-base">
          Three layers, one case. Designed to protect your phone and show off your style.
        </figcaption>
      </figure>
    </section>
  );
}
