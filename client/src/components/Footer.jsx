import { Mail } from "lucide-react";
import WhatsAppIcon from "./WhatsAppIcon.jsx";
import { BRAND_NAME, CONTACT_EMAIL, SOCIAL_LINKS, WHATSAPP_NUMBER } from "../config.js";
import { whatsappUrl } from "./WhatsAppButton.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";

// Hand-drawn social icons (inline SVG, no extra dependency)
const socials = [
  {
    name: "Facebook",
    svg: <path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v8h4v-8h3l1-4h-4V8z" fill="currentColor" />,
  },
  {
    name: "Instagram",
    svg: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
      </>
    ),
  },
  {
    name: "YouTube",
    svg: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M10 9l5 3-5 3z" fill="currentColor" />
      </>
    ),
  },
];

const columns = [
  { title: "About Us", links: ["Privacy Policy", "Terms & Conditions", "Our Blogs"] },
  { title: "Customer Service", links: ["Shipping Policy", "Return & Refund Policy", "Order Tracking"] },
  { title: "Connect With Our Team", links: ["Contact Us", "Support Timings : 9.00 AM TO 6.00 PM"] },
];

// Gold footer with black text; icons are black circles with gold glyphs
const iconCls = "rounded-full bg-black p-2.5 text-gold transition-colors hover:bg-white hover:text-black";

export default function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="mt-10 bg-gradient-to-br from-[#E8CB6A] via-gold to-[#B8860B] text-black">
      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-12 sm:grid-cols-2 lg:grid-cols-3">
        {columns.map((col) => (
          <div key={col.title}>
            <h3 className="mb-3 text-lg font-extrabold">{t(col.title)}</h3>
            <ul className="space-y-2 text-sm font-medium">
              {col.links.map((l) => (
                <li key={l}>{t(l)}</li>
              ))}
              {col.title === "Connect With Our Team" && (
                <>
                  <li>
                    <a href={`mailto:${CONTACT_EMAIL}`} className="underline-offset-2 hover:underline">{CONTACT_EMAIL}</a>
                  </li>
                  <li>
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                      {t("WhatsApp")}: +{WHATSAPP_NUMBER.slice(0, 2)} {WHATSAPP_NUMBER.slice(2)}
                    </a>
                  </li>
                </>
              )}
            </ul>
          </div>
        ))}
      </div>

      <div className="mx-auto max-w-7xl border-t border-black/30 px-6 py-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <h3 className="mb-3 font-extrabold">{t("Subscribe to our emails")}</h3>
            <input
              type="email"
              placeholder={t("Email")}
              className="w-full max-w-xs rounded border border-black/60 bg-transparent px-3 py-2 text-sm placeholder-black/60 outline-none focus:border-black md:w-72"
            />
          </div>
          <div className="flex gap-4">
            {/* contact icons */}
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className={iconCls}>
              <WhatsAppIcon className="h-5 w-5" bubble="currentColor" handset="#0B0B0B" />
            </a>
            <a href={`mailto:${CONTACT_EMAIL}`} aria-label="Email" className={iconCls}>
              <Mail className="h-5 w-5" />
            </a>
            {socials.map((s) => {
              const href = SOCIAL_LINKS[s.name];
              const icon = <svg viewBox="0 0 24 24" className="h-5 w-5">{s.svg}</svg>;
              // link only when a URL is set in config.js
              return href ? (
                <a key={s.name} href={href} target="_blank" rel="noopener noreferrer" aria-label={s.name} className={iconCls}>
                  {icon}
                </a>
              ) : (
                <span key={s.name} aria-label={s.name} className={iconCls}>{icon}</span>
              );
            })}
          </div>
        </div>
        <p className="mt-8 text-center text-xs font-medium">© 2026, {BRAND_NAME}. {t("All rights reserved.")}</p>
      </div>
    </footer>
  );
}
