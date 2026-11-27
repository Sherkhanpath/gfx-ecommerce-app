// WhatsApp-style logo: speech bubble with a tail and a phone handset inside.
// `bubble` = bubble colour, `handset` = handset colour (defaults: white bubble, green handset)
export default function WhatsAppIcon({ className = "", bubble = "#fff", handset = "#25D366" }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="13" fill={bubble} />
      <polygon points="3.5,29 6,20.5 11.5,25" fill={bubble} />
      <g transform="translate(8.6 8.6) scale(0.6)" fill={handset}>
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
      </g>
    </svg>
  );
}
