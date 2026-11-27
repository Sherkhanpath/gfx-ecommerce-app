import { useEffect, useRef, useState } from "react";
import { cloudinaryUrl } from "../utils/cloudinaryUrl.js";
import { Play } from "lucide-react";
import { getReels } from "../services/reelService.js";
import { useLanguage } from "../context/LanguageContext.jsx";

// true when the visitor asked the system for less motion
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// One square reel card. The video file is only attached when the card is near the viewport,
// and it plays only while it is on screen.
function ReelCard({ reel, href, still }) {
  const { t } = useLanguage();
  const cardRef = useRef(null);
  const videoRef = useRef(null);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const card = cardRef.current;
    if (still || !card || typeof IntersectionObserver === "undefined") return;
    // Start loading a little before the card is visible
    const nearIO = new IntersectionObserver(([e]) => e.isIntersecting && (setNear(true), nearIO.disconnect()), { rootMargin: "300px" });
    // Play when on screen, pause when off screen
    const playIO = new IntersectionObserver(
      ([e]) => setVisible(e.isIntersecting),
      { threshold: 0.4 }
    );
    nearIO.observe(card);
    playIO.observe(card);
    return () => {
      nearIO.disconnect();
      playIO.disconnect();
    };
  }, [still]);

  // Play only while on screen (also right after the file gets attached); pause otherwise
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (visible && near) v.play().catch(() => {});
    else v.pause();
  }, [visible, near]);

  const media = still ? (
    <img src={cloudinaryUrl(reel.poster, 400)} alt="" width={400} height={400} loading="lazy" decoding="async" className="h-full w-full object-cover" />
  ) : (
    <video
      ref={videoRef}
      src={near ? reel.video.url : undefined}
      poster={reel.poster}
      preload="none"
      autoPlay
      muted
      loop
      playsInline
      className="h-full w-full object-cover"
    />
  );

  const cls = "group relative block aspect-square overflow-hidden rounded-xl bg-gray-200 shadow-sm";
  const icon = (
    <span className="absolute right-2 top-2 rounded-full bg-black/50 p-1.5 text-white" aria-hidden="true">
      <Play size={14} fill="currentColor" />
    </span>
  );

  // No link at all: the card is not clickable
  if (!href)
    return (
      <div ref={cardRef} className={cls}>
        {media}
        {icon}
      </div>
    );
  return (
    <a ref={cardRef} href={href} target="_blank" rel="noopener noreferrer" aria-label={t("Open this reel on Instagram")} className={`${cls} transition-transform hover:scale-[1.02]`}>
      {media}
      {icon}
    </a>
  );
}

// Card width: 2 per row on mobile, up to 4 per row on desktop. Fewer reels get wider cards (gap = 0.75rem / 1rem).
const cellWidth = (n) =>
  n === 1
    ? "w-full max-w-sm"
    : n === 2
      ? "w-[calc(50%-0.375rem)] md:w-[calc(50%-0.5rem)] md:max-w-sm"
      : n === 3
        ? "w-[calc(50%-0.375rem)] md:w-[calc(33.333%-0.667rem)]"
        : "w-[calc(50%-0.375rem)] md:w-[calc(25%-0.75rem)]";

// "Follow Us On Instagram": heading, grid of reels, Follow button.
// Hidden when the API fails or there are no reels.
export default function InstagramReels() {
  const { t } = useLanguage();
  const [data, setData] = useState({ loading: true, instagramUrl: "", reels: [] });
  const still = reducedMotion();

  useEffect(() => {
    getReels()
      .then((d) => setData({ loading: false, instagramUrl: d?.instagramUrl || "", reels: d?.reels || [] }))
      .catch(() => setData({ loading: false, instagramUrl: "", reels: [] }));
  }, []);

  if (!data.loading && !data.reels.length) return null;

  return (
    <section className="mx-auto my-10 max-w-6xl px-4" aria-label={t("Follow us on Instagram")}>
      <h2 className="mb-6 text-center text-2xl font-extrabold text-maroon md:text-3xl">{t("Follow Us On Instagram")}</h2>

      {data.loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="skeleton aspect-square rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          {/* Centered rows: a partly filled last row (or only 1-3 reels) is centered, so no empty gap is left */}
          <div className="flex flex-wrap justify-center gap-3 md:gap-4">
            {data.reels.map((r) => (
              <div key={r._id} className={`${cellWidth(data.reels.length)}`}>
                <ReelCard reel={r} href={r.link || data.instagramUrl} still={still} />
              </div>
            ))}
          </div>
          {data.instagramUrl && (
            <div className="mt-6 text-center">
              <a
                href={data.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block rounded-lg bg-[#E8731A] px-8 py-2.5 text-sm font-semibold text-white hover:opacity-90"
              >
                {t("Follow us")}
              </a>
            </div>
          )}
        </>
      )}
    </section>
  );
}
