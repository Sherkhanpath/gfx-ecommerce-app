import WhatsAppIcon from "./WhatsAppIcon.jsx";
import { WHATSAPP_NUMBER, WHATSAPP_TEXT } from "../config.js";
import { useLanguage } from "../context/LanguageContext.jsx";

// Opens a WhatsApp chat with the store number
export const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_TEXT)}`;

// Floating green chat button, fixed bottom-right on every section
export default function WhatsAppButton() {
  const { t } = useLanguage();
  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("Chat on WhatsApp")}
      className="fixed bottom-5 right-5 z-50 rounded-full bg-[#25D366] p-2.5 shadow-lg ring-2 ring-white transition-transform hover:scale-110"
    >
      <WhatsAppIcon className="h-9 w-9" />
    </a>
  );
}
