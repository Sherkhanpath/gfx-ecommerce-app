import { useId } from "react";

// Original, generated phone-case artwork (inline SVG). Used when a product image file is missing.
// Every design below is drawn in a 120 x 240 box; no real people, brands or characters.

const Veins = ({ stroke, op = 0.25 }) => (
  <g fill="none" stroke={stroke} strokeWidth="1" opacity={op}>
    <path d="M0 60 C30 80 50 30 120 90" />
    <path d="M20 240 C40 180 80 200 120 140" />
    <path d="M0 150 C40 130 60 170 120 200" />
    <path d="M60 0 C70 40 40 70 70 110" />
  </g>
);

const Flower = ({ x, y, r, c }) => (
  <g transform={`translate(${x} ${y})`}>
    {[0, 72, 144, 216, 288].map((a) => (
      <ellipse key={a} cy={-r} rx={r * 0.6} ry={r} fill={c} transform={`rotate(${a})`} />
    ))}
    <circle r={r * 0.5} fill="#fde047" />
  </g>
);

const Star = ({ x, y, s = 1, c = "#fff" }) => (
  <polygon points="0,-5 1.5,-1.5 5,0 1.5,1.5 0,5 -1.5,1.5 -5,0 -1.5,-1.5" fill={c} transform={`translate(${x} ${y}) scale(${s})`} />
);

// Points string for an n-point star
const starPts = (cx, cy, R, r, n = 5) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI / n) * i - Math.PI / 2;
    const rad = i % 2 ? r : R;
    return `${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

// Reusable rug pattern (diamond grid)
const rug = (p, fg, bg) => (
  <pattern id={`${p}r`} width="14" height="14" patternUnits="userSpaceOnUse">
    <rect width="14" height="14" fill={bg} />
    <path d="M7 1 L13 7 L7 13 L1 7Z" fill="none" stroke={fg} strokeWidth="1.2" />
  </pattern>
);

// design id -> (uniqueIdPrefix) => svg content
const DESIGNS = {
  // ---- Top selling ----
  "never-give-up": () => (
    <>
      <rect width="120" height="240" fill="#0b0b0b" />
      <rect x="10" y="10" width="100" height="220" rx="16" fill="none" stroke="#F5B335" strokeWidth="1.5" />
      {["NEVER", "GIVE", "UP"].map((t, i) => (
        <text key={t} x="60" y={118 + i * 32} textAnchor="middle" fontSize={i === 2 ? 38 : 26} fontWeight="800" fill="#F5B335">
          {t}
        </text>
      ))}
      <rect x="35" y="206" width="50" height="2" fill="#F5B335" />
    </>
  ),
  "play-with-heart": (p) => (
    <>
      <defs>
        <linearGradient id={`${p}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e3a8a" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <rect width="120" height="240" fill={`url(#${p}a)`} />
      <circle cx="60" cy="125" r="42" fill="#E8731A" />
      <g transform="rotate(30 60 135)">
        <rect x="52" y="85" width="16" height="62" rx="5" fill="#f5deb3" />
        <rect x="57" y="147" width="6" height="28" rx="3" fill="#78350f" />
      </g>
      <circle cx="88" cy="155" r="8" fill="#dc2626" />
      <path d="M60 212 c-14-9-20-17-12-23 c5-4 10-1 12 4 c2-5 7-8 12-4 c8 6 2 14-12 23z" fill="#fff" />
      <text x="60" y="228" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">PLAY WITH HEART</text>
    </>
  ),
  "horn-ok": () => (
    <>
      <rect width="120" height="240" fill="#facc15" />
      <rect width="120" height="26" fill="#dc2626" />
      <rect y="26" width="120" height="8" fill="#15803d" />
      <rect x="10" y="80" width="100" height="62" rx="6" fill="#dc2626" stroke="#1e3a8a" strokeWidth="3" />
      <text x="60" y="108" textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff">HORN OK</text>
      <text x="60" y="132" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fde047">PLEASE</text>
      {[18, 39, 60, 81, 102].map((x, i) => (
        <Flower key={x} x={x} y="172" r="7" c={["#dc2626", "#2563eb", "#15803d", "#ea580c", "#9333ea"][i]} />
      ))}
      <rect y="200" width="120" height="14" fill="#2563eb" />
      <rect y="214" width="120" height="14" fill="#dc2626" />
      <rect y="228" width="120" height="12" fill="#15803d" />
    </>
  ),
  "golden-mandala": () => (
    <>
      <rect width="120" height="240" fill="#0b0b0b" />
      <g transform="translate(60 140)" fill="none" stroke="#F5B335" strokeWidth="1.4">
        {Array.from({ length: 12 }).map((_, i) => (
          <ellipse key={i} cy="-36" rx="8" ry="20" transform={`rotate(${i * 30})`} />
        ))}
        {Array.from({ length: 8 }).map((_, i) => (
          <ellipse key={i} cy="-18" rx="5" ry="11" transform={`rotate(${i * 45 + 22})`} />
        ))}
        <circle r="55" strokeDasharray="2 3" />
        <circle r="7" fill="#F5B335" />
      </g>
    </>
  ),
  "golden-hour": (p) => (
    <>
      <defs>
        <linearGradient id={`${p}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde047" />
          <stop offset="0.5" stopColor="#f97316" />
          <stop offset="1" stopColor="#be185d" />
        </linearGradient>
      </defs>
      <rect width="120" height="240" fill={`url(#${p}a)`} />
      <circle cx="60" cy="140" r="30" fill="#fff3c4" opacity="0.95" />
      {[170, 182, 194, 206].map((y, i) => (
        <rect key={y} x="0" y={y} width="120" height={3 + i} fill="#9d174d" opacity="0.7" />
      ))}
      <text x="60" y="228" textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff" letterSpacing="2">GOLDEN HOUR</text>
    </>
  ),
  "samurai-girl": () => (
    <>
      <rect width="120" height="240" fill="#b91c1c" />
      <circle cx="60" cy="125" r="46" fill="#f5f5f5" />
      <path d="M36 132 C36 92 84 92 84 132 L84 172 L75 152 L75 130 C75 112 45 112 45 130 L45 152 L36 172Z" fill="#0b0b0b" />
      <circle cx="60" cy="132" r="15" fill="#fde7d9" />
      <path d="M45 124 C52 116 68 116 75 124 C70 122 50 122 45 124Z" fill="#0b0b0b" />
      <circle cx="54" cy="134" r="1.8" fill="#0b0b0b" />
      <circle cx="66" cy="134" r="1.8" fill="#0b0b0b" />
      <path d="M56 141 Q60 144 64 141" stroke="#b91c1c" strokeWidth="1.5" fill="none" />
      <line x1="22" y1="205" x2="98" y2="160" stroke="#e5e7eb" strokeWidth="3" strokeLinecap="round" />
      <line x1="16" y1="209" x2="26" y2="203" stroke="#0b0b0b" strokeWidth="6" strokeLinecap="round" />
      <text x="60" y="228" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff" letterSpacing="2">SAMURAI GIRL</text>
    </>
  ),
  "stay-humble": () => (
    <>
      <rect width="120" height="240" fill="#f5efe0" />
      <text x="60" y="118" textAnchor="middle" fontSize="26" fontWeight="300" fill="#3b2f2f">stay</text>
      <text x="60" y="148" textAnchor="middle" fontSize="26" fontWeight="700" fontStyle="italic" fill="#3b2f2f">humble.</text>
      <rect x="50" y="162" width="20" height="2" fill="#3b2f2f" />
      <circle cx="60" cy="205" r="3" fill="#3b2f2f" />
    </>
  ),
  "astronaut-galaxy": (p) => (
    <>
      <defs>
        <linearGradient id={`${p}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1e1b4b" />
          <stop offset="0.6" stopColor="#6d28d9" />
          <stop offset="1" stopColor="#db2777" />
        </linearGradient>
      </defs>
      <rect width="120" height="240" fill={`url(#${p}a)`} />
      {[[90, 30], [20, 95], [102, 112], [28, 205], [96, 205], [72, 62]].map(([x, y], i) => (
        <Star key={i} x={x} y={y} s={0.6 + (i % 3) * 0.3} />
      ))}
      <circle cx="92" cy="80" r="14" fill="#f59e0b" />
      <ellipse cx="92" cy="80" rx="24" ry="5" fill="none" stroke="#fde68a" strokeWidth="2" transform="rotate(-20 92 80)" />
      <rect x="38" y="158" width="34" height="38" rx="12" fill="#e2e8f0" />
      <rect x="33" y="162" width="8" height="26" rx="4" fill="#94a3b8" />
      <circle cx="55" cy="140" r="24" fill="#f1f5f9" />
      <ellipse cx="55" cy="141" rx="16" ry="13" fill="#1e293b" />
      <ellipse cx="50" cy="137" rx="5" ry="3" fill="#475569" />
      <line x1="38" y1="170" x2="22" y2="186" stroke="#e2e8f0" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  "gold-lion": () => (
    <>
      <rect width="120" height="240" fill="#0b0b0b" />
      <g transform="translate(60 135)" fill="none" stroke="#F5B335" strokeWidth="1.6" strokeLinecap="round">
        {Array.from({ length: 20 }).map((_, i) => (
          <line key={i} x1="0" y1="-34" x2="0" y2={i % 2 ? -50 : -56} transform={`rotate(${i * 18})`} />
        ))}
        <circle r="30" />
        <circle cx="-22" cy="-24" r="6" />
        <circle cx="22" cy="-24" r="6" />
        <path d="M-12 -6 q4 -4 8 0 M4 -6 q4 -4 8 0" />
        <path d="M-5 6 L5 6 L0 13Z" />
        <path d="M0 13 V19 M-9 22 Q0 28 9 22" />
      </g>
    </>
  ),
  "game-day": () => (
    <>
      <rect width="120" height="240" fill="#166534" />
      <rect x="10" y="100" width="100" height="125" fill="none" stroke="#fff" strokeWidth="1.5" opacity="0.7" />
      <line x1="10" y1="162" x2="110" y2="162" stroke="#fff" strokeWidth="1.5" opacity="0.7" />
      <circle cx="60" cy="162" r="18" fill="none" stroke="#fff" strokeWidth="1.5" opacity="0.7" />
      <circle cx="60" cy="162" r="16" fill="#fff" />
      <polygon points="60,153 68,159 65,169 55,169 52,159" fill="#111" />
      <text x="60" y="84" textAnchor="middle" fontSize="22" fontWeight="800" fill="#fff">GAME</text>
      <text x="60" y="212" textAnchor="middle" fontSize="16" fontWeight="800" fill="#fff">DAY</text>
    </>
  ),
  "no-pain-no-gain": (p) => (
    <>
      <defs>
        <filter id={`${p}f`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <rect width="120" height="240" fill="#0a0a14" />
      {[
        { t: "NO PAIN", y: 175, c: "#ff2d95" },
        { t: "NO GAIN", y: 201, c: "#22d3ee" },
      ].map((l) => (
        <g key={l.t}>
          <text x="60" y={l.y} textAnchor="middle" fontSize="19" fontWeight="800" fill={l.c} filter={`url(#${p}f)`}>{l.t}</text>
          <text x="60" y={l.y} textAnchor="middle" fontSize="19" fontWeight="800" fill="#fff" stroke={l.c} strokeWidth="1">{l.t}</text>
        </g>
      ))}
      <g filter={`url(#${p}f)`} fill="#22d3ee"><rect x="25" y="118" width="70" height="6" /></g>
      <rect x="25" y="118" width="70" height="6" fill="#a5f3fc" />
      <rect x="20" y="102" width="9" height="38" rx="2" fill="#ff2d95" />
      <rect x="91" y="102" width="9" height="38" rx="2" fill="#ff2d95" />
    </>
  ),
  "no-bad-vibes": () => (
    <>
      <rect width="120" height="240" fill="#fde047" />
      <circle cx="30" cy="100" r="30" fill="#f472b6" opacity="0.8" />
      <circle cx="95" cy="190" r="34" fill="#22d3ee" opacity="0.8" />
      <circle cx="90" cy="110" r="18" fill="#fb923c" opacity="0.9" />
      <g transform="rotate(-12 60 140)" fontWeight="800" strokeLinejoin="round" style={{ paintOrder: "stroke" }}>
        <text x="60" y="130" textAnchor="middle" fontSize="38" fill="#111" stroke="#fff" strokeWidth="3">NO</text>
        <text x="60" y="162" textAnchor="middle" fontSize="32" fill="#ec4899" stroke="#111" strokeWidth="2">BAD</text>
        <text x="60" y="190" textAnchor="middle" fontSize="28" fill="#fff" stroke="#111" strokeWidth="2">VIBES</text>
      </g>
    </>
  ),

  // ---- Top selling themes (all original, no real people / brands) ----
  "cinema-clapper": () => (
    <>
      <rect width="120" height="240" fill="#3b0a0a" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={i * 22} width="11" height="240" fill="#7f1d1d" opacity="0.7" />
      ))}
      <polygon points="60,0 15,150 105,150" fill="#fde68a" opacity="0.22" />
      <g transform="translate(20 110)">
        <rect y="16" width="80" height="58" rx="3" fill="#111" stroke="#F5B335" strokeWidth="2" />
        <rect width="80" height="16" rx="2" fill="#fff" />
        {[0, 1, 2, 3].map((i) => (
          <polygon key={i} points={`${i * 20 + 4},0 ${i * 20 + 14},0 ${i * 20 + 8},16 ${i * 20 - 2},16`} fill="#111" />
        ))}
        <text x="40" y="52" textAnchor="middle" fontSize="15" fontWeight="800" fill="#F5B335">ACTION!</text>
      </g>
      <text x="60" y="215" textAnchor="middle" fontSize="9" fontWeight="700" fill="#F5B335" letterSpacing="1">LIGHTS · CAMERA</text>
    </>
  ),
  "superstar": () => (
    <>
      <rect width="120" height="240" fill="#0b1020" />
      {[[-40, 0], [0, 0], [40, 0]].map(([dx], i) => (
        <polygon key={i} points={`${60 + dx * 0.2},0 ${60 + dx - 24},170 ${60 + dx + 24},170`} fill="#93c5fd" opacity="0.13" />
      ))}
      <polygon points={starPts(60, 125, 38, 16)} fill="#F5B335" stroke="#fde68a" strokeWidth="2" />
      <text x="60" y="198" textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff" letterSpacing="3">SUPER</text>
      <text x="60" y="220" textAnchor="middle" fontSize="20" fontWeight="800" fill="#F5B335" letterSpacing="3">STAR</text>
    </>
  ),
  "cricket-jersey": () => (
    <>
      <rect width="120" height="240" fill="#1e3a8a" />
      <path d="M26 104 L48 84 Q60 98 72 84 L94 104 L86 126 L80 120 L80 200 L40 200 L40 120 L34 126Z" fill="#2563eb" stroke="#fff" strokeWidth="2" />
      <path d="M26 104 L34 126 M94 104 L86 126" stroke="#E8731A" strokeWidth="5" />
      <text x="60" y="130" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff" letterSpacing="1">STRIKER</text>
      <text x="60" y="170" textAnchor="middle" fontSize="38" fontWeight="800" fill="#fde68a">99</text>
      <text x="60" y="226" textAnchor="middle" fontSize="9" fontWeight="700" fill="#93c5fd" letterSpacing="2">CRICKET FAN</text>
    </>
  ),
  "cricket-stadium": (p) => (
    <>
      <defs>
        <linearGradient id={`${p}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f172a" />
          <stop offset="1" stopColor="#1e3a8a" />
        </linearGradient>
      </defs>
      <rect width="120" height="240" fill={`url(#${p}a)`} />
      {[28, 92].map((x) => (
        <g key={x}>
          <rect x={x - 2} y="90" width="4" height="60" fill="#475569" />
          <circle cx={x} cy="84" r="12" fill="#fde68a" opacity="0.9" />
          <circle cx={x} cy="84" r="22" fill="#fde68a" opacity="0.18" />
        </g>
      ))}
      <ellipse cx="60" cy="190" rx="52" ry="34" fill="#15803d" />
      <rect x="54" y="170" width="12" height="40" fill="#d6b87a" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={55 + i * 4} y="160" width="1.6" height="16" fill="#f5deb3" />
      ))}
      <circle cx="82" cy="150" r="5" fill="#dc2626" />
      <text x="60" y="232" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff" letterSpacing="2">NIGHT MATCH</text>
    </>
  ),
  "wolf": (p) => (
    <>
      <defs>
        <linearGradient id={`${p}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f172a" />
          <stop offset="1" stopColor="#334155" />
        </linearGradient>
      </defs>
      <rect width="120" height="240" fill={`url(#${p}a)`} />
      <circle cx="60" cy="140" r="52" fill="#e2e8f0" opacity="0.12" />
      <polygon points="60,205 34,158 28,104 46,122 52,92 60,114 68,92 74,122 92,104 86,158" fill="#94a3b8" />
      <polygon points="60,205 46,160 60,150 74,160" fill="#cbd5e1" />
      <polygon points="60,172 53,162 67,162" fill="#0f172a" />
      <polygon points="44,136 56,142 46,146" fill="#fde047" />
      <polygon points="76,136 64,142 74,146" fill="#fde047" />
      <text x="60" y="228" textAnchor="middle" fontSize="12" fontWeight="800" fill="#e2e8f0" letterSpacing="4">HOWL</text>
    </>
  ),
  "tiger": (p) => (
    <>
      <defs>
        <linearGradient id={`${p}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7c2d12" />
          <stop offset="1" stopColor="#ea580c" />
        </linearGradient>
      </defs>
      <rect width="120" height="240" fill={`url(#${p}a)`} />
      <circle cx="34" cy="108" r="12" fill="#f59e0b" />
      <circle cx="86" cy="108" r="12" fill="#f59e0b" />
      <circle cx="60" cy="140" r="36" fill="#f59e0b" />
      <ellipse cx="60" cy="156" rx="18" ry="14" fill="#fff7ed" />
      <g stroke="#111" strokeWidth="3" strokeLinecap="round">
        <path d="M60 106 V124 M48 108 L52 122 M72 108 L68 122 M26 138 L40 140 M94 138 L80 140 M28 152 L42 150 M92 152 L78 150" />
      </g>
      <circle cx="49" cy="136" r="4" fill="#84cc16" />
      <circle cx="71" cy="136" r="4" fill="#84cc16" />
      <circle cx="49" cy="136" r="1.6" fill="#111" />
      <circle cx="71" cy="136" r="1.6" fill="#111" />
      <polygon points="60,150 54,156 66,156" fill="#f472b6" />
      <text x="60" y="222" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" letterSpacing="4">TIGER</text>
    </>
  ),
  "singer-mic": (p) => (
    <>
      <defs>
        <linearGradient id={`${p}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4c1d95" />
          <stop offset="1" stopColor="#be185d" />
        </linearGradient>
      </defs>
      <rect width="120" height="240" fill={`url(#${p}a)`} />
      <polygon points="60,70 20,240 100,240" fill="#fff" opacity="0.1" />
      <circle cx="60" cy="118" r="19" fill="#d1d5db" stroke="#fff" strokeWidth="2" />
      <path d="M44 112 H76 M42 120 H78 M46 128 H74" stroke="#6b7280" strokeWidth="1.5" />
      <path d="M52 134 H68 L64 176 H56Z" fill="#111827" />
      <text x="26" y="100" fontSize="18" fill="#fde68a">♪</text>
      <text x="86" y="160" fontSize="22" fill="#fde68a">♫</text>
      <text x="60" y="214" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" letterSpacing="3">LIVE ON</text>
      <text x="60" y="230" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fde68a" letterSpacing="3">STAGE</text>
    </>
  ),
  "sports-car": (p) => (
    <>
      <defs>
        <linearGradient id={`${p}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbbf24" />
          <stop offset="0.6" stopColor="#ea580c" />
          <stop offset="1" stopColor="#7c2d12" />
        </linearGradient>
      </defs>
      <rect width="120" height="240" fill={`url(#${p}a)`} />
      <circle cx="60" cy="130" r="30" fill="#fff3c4" opacity="0.9" />
      <rect y="190" width="120" height="50" fill="#1c1917" />
      <path d="M12 190 L20 176 Q30 168 50 166 L70 152 Q82 148 92 152 L106 166 L110 176 Q116 178 116 186 L116 192 L12 192Z" fill="#dc2626" />
      <path d="M52 166 L72 154 Q80 152 88 155 L98 166Z" fill="#fecaca" opacity="0.85" />
      {[34, 94].map((x) => (
        <g key={x}>
          <circle cx={x} cy="194" r="10" fill="#111" />
          <circle cx={x} cy="194" r="5" fill="#9ca3af" />
        </g>
      ))}
      <text x="60" y="228" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fde68a" letterSpacing="3">SPEED</text>
    </>
  ),
  "racing-car": (p) => (
    <>
      <defs>
        <pattern id={`${p}k`} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="#fff" />
          <rect width="6" height="6" fill="#111" />
          <rect x="6" y="6" width="6" height="6" fill="#111" />
        </pattern>
      </defs>
      <rect width="120" height="240" fill="#18181b" />
      <rect y="214" width="120" height="12" fill={`url(#${p}k)`} />
      <rect y="70" width="120" height="6" fill="#dc2626" opacity="0.8" />
      <rect x="34" y="88" width="52" height="8" rx="2" fill="#f4f4f5" />
      <rect x="48" y="96" width="24" height="86" rx="10" fill="#dc2626" />
      <circle cx="60" cy="128" r="7" fill="#111" />
      <rect x="36" y="176" width="48" height="8" rx="2" fill="#f4f4f5" />
      {[[34, 100], [78, 100], [34, 156], [78, 156]].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="8" height="22" rx="2" fill="#27272a" stroke="#71717a" />
      ))}
      <text x="60" y="206" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" letterSpacing="3">RACE DAY</text>
    </>
  ),
  "islamic-name": (p, name = "محمد") => (
    <>
      <defs>
        <linearGradient id={`${p}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#064e3b" />
          <stop offset="1" stopColor="#022c22" />
        </linearGradient>
        <pattern id={`${p}s`} width="20" height="20" patternUnits="userSpaceOnUse">
          <polygon points={starPts(10, 10, 8, 4, 8)} fill="none" stroke="#D4AF37" strokeWidth="0.7" opacity="0.5" />
        </pattern>
      </defs>
      <rect width="120" height="240" fill={`url(#${p}a)`} />
      <rect width="120" height="240" fill={`url(#${p}s)`} />
      <rect x="9" y="9" width="102" height="222" rx="16" fill="none" stroke="#D4AF37" strokeWidth="1.5" />
      <circle cx="60" cy="100" r="13" fill="#D4AF37" />
      <circle cx="65" cy="97" r="11" fill="#064e3b" />
      <polygon points={starPts(74, 90, 4, 1.6)} fill="#D4AF37" />
      <rect x="20" y="130" width="80" height="48" rx="8" fill="#022c22" stroke="#D4AF37" strokeWidth="1.5" />
      <text x="60" y="164" textAnchor="middle" fontSize={name.length > 4 ? 24 : 30} fontWeight="700" fill="#F5D77A">{name}</text>
    </>
  ),

  // ---- Your Name, Your Vibe ----
  "persian-name": (p) => (
    <>
      <defs>{rug(p, "#F5B335", "#0b0b0b")}</defs>
      <rect width="120" height="240" fill="#0b0b0b" />
      <rect x="8" y="70" width="104" height="162" fill={`url(#${p}r)`} opacity="0.6" stroke="#F5B335" strokeWidth="3" />
      <polygon points="60,112 98,150 60,188 22,150" fill="#0b0b0b" stroke="#F5B335" strokeWidth="2" />
      <text x="60" y="162" textAnchor="middle" fontSize="30" fontWeight="700" fill="#F5B335">نور</text>
    </>
  ),
  "red-rug": (p) => (
    <>
      <defs>{rug(p, "#fde68a", "#7f1d1d")}</defs>
      <rect width="120" height="240" fill="#7f1d1d" />
      <rect x="8" y="70" width="104" height="162" fill={`url(#${p}r)`} stroke="#fde68a" strokeWidth="3" />
      <polygon points="60,112 98,150 60,188 22,150" fill="#1c1917" stroke="#fde68a" strokeWidth="2" />
      <text x="60" y="157" textAnchor="middle" fontSize="19" fontWeight="700" fill="#fde68a">Rohan</text>
    </>
  ),
  "pink-ribbons": () => (
    <>
      <rect width="120" height="240" fill="#fbcfe8" />
      <path d="M0 80 C40 120 80 60 120 110" fill="none" stroke="#ec4899" strokeWidth="7" />
      <path d="M0 200 C40 160 80 220 120 170" fill="none" stroke="#f472b6" strokeWidth="7" />
      <g transform="translate(60 125)">
        <ellipse cx="-16" rx="16" ry="10" fill="#ec4899" transform="rotate(-20 -16 0)" />
        <ellipse cx="16" rx="16" ry="10" fill="#ec4899" transform="rotate(20 16 0)" />
        <circle r="7" fill="#be185d" />
      </g>
      <text x="60" y="195" textAnchor="middle" fontSize="28" fill="#9d174d" fontFamily="'Dancing Script', cursive" fontWeight="700">Isabella</text>
    </>
  ),
  // Persian-rug patchwork with a name banner (recolour with `hue`)
  // plain red patchwork with a cream name (like the red-rug photo)
  "rug-plain": (p, name = "Fatima") => (
    <>
      <defs>{rug(p, "#fca5a5", "#7f1d1d")}</defs>
      <rect width="120" height="240" fill="#7f1d1d" />
      <rect x="0" y="70" width="70" height="90" fill={`url(#${p}r)`} />
      <rect x="70" y="90" width="50" height="150" fill="#991b1b" />
      <rect x="70" y="90" width="50" height="150" fill={`url(#${p}r)`} opacity="0.6" />
      <rect x="0" y="160" width="70" height="80" fill="#450a0a" />
      <rect x="0" y="160" width="70" height="80" fill={`url(#${p}r)`} opacity="0.5" />
      <text x="60" y="130" textAnchor="middle" fontSize="22" fontWeight="700" fill="#fde7d4" fontFamily="'Dancing Script', cursive">{name}</text>
    </>
  ),
  "patchwork-rug": (p, name = "Aisha") => (
    <>
      <defs>{rug(p, "#f5d0c5", "#7f1d1d")}</defs>
      <rect width="120" height="240" fill="#7f1d1d" />
      <rect x="0" y="70" width="60" height="90" fill={`url(#${p}r)`} />
      <rect x="60" y="100" width="60" height="140" fill="#9f1239" />
      <rect x="60" y="100" width="60" height="140" fill={`url(#${p}r)`} opacity="0.7" />
      <rect x="0" y="160" width="60" height="80" fill="#450a0a" />
      <rect x="0" y="160" width="60" height="80" fill={`url(#${p}r)`} opacity="0.5" />
      <rect x="14" y="110" width="92" height="34" rx="3" fill="#faf5f0" />
      <text x="60" y="133" textAnchor="middle" fontSize={name.length > 7 ? 15 : 19} fontWeight="800" fill="#1c1917">{name}</text>
      <ellipse cx="22" cy="108" rx="9" ry="6" fill="#f9a8d4" transform="rotate(-25 22 108)" />
      <ellipse cx="98" cy="108" rx="9" ry="6" fill="#f9a8d4" transform="rotate(25 98 108)" />
    </>
  ),
  "doctor-name": () => (
    <>
      <rect width="120" height="240" fill="#ccfbf1" />
      <path d="M30 190 C30 150 90 150 90 190 L90 200 L30 200Z" fill="#fff" stroke="#0f766e" strokeWidth="1.5" />
      <path d="M48 156 L60 176 L72 156" fill="none" stroke="#0f766e" strokeWidth="2" />
      <path d="M46 160 C46 182 74 182 74 160" fill="none" stroke="#0369a1" strokeWidth="2" />
      <circle cx="60" cy="120" r="22" fill="#fcd9b6" />
      <path d="M38 118 C38 94 82 94 82 118 C76 108 44 108 38 118Z" fill="#3f2a1d" />
      <circle cx="52" cy="122" r="2" fill="#222" />
      <circle cx="68" cy="122" r="2" fill="#222" />
      <path d="M53 131 Q60 137 67 131" fill="none" stroke="#b45309" strokeWidth="1.8" />
      <circle cx="60" cy="98" r="5" fill="#fff" stroke="#0f766e" />
      <text x="60" y="224" textAnchor="middle" fontSize="15" fontWeight="800" fill="#0f766e">Dr. Shreya</text>
    </>
  ),
  "gold-monogram": () => (
    <>
      <rect width="120" height="240" fill="#0c0c0c" />
      <Veins stroke="#fff" />
      <circle cx="60" cy="140" r="38" fill="none" stroke="#F5B335" strokeWidth="2" />
      <circle cx="60" cy="140" r="33" fill="none" stroke="#F5B335" strokeWidth="0.8" />
      <text x="60" y="152" textAnchor="middle" fontSize="32" fontWeight="700" fill="#F5B335" fontFamily="Georgia, serif">AK</text>
    </>
  ),
  "neon-name": (p) => (
    <>
      <defs>
        <pattern id={`${p}b`} width="30" height="20" patternUnits="userSpaceOnUse">
          <rect width="30" height="20" fill="#292524" />
          <path d="M0 10H30M15 0V10M0 10V20" stroke="#57534e" strokeWidth="1.5" />
        </pattern>
        <filter id={`${p}f`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <rect width="120" height="240" fill={`url(#${p}b)`} />
      <text x="60" y="150" textAnchor="middle" fontSize="34" fontWeight="800" fill="#ff2d95" filter={`url(#${p}f)`}>Zara</text>
      <text x="60" y="150" textAnchor="middle" fontSize="34" fontWeight="800" fill="#ffd6ec" stroke="#ff2d95" strokeWidth="1">Zara</text>
      <rect x="28" y="162" width="64" height="3" rx="2" fill="#22d3ee" />
    </>
  ),
  "kawaii-name": (p) => (
    <>
      <defs>
        <linearGradient id={`${p}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbcfe8" />
          <stop offset="1" stopColor="#bfdbfe" />
        </linearGradient>
      </defs>
      <rect width="120" height="240" fill={`url(#${p}a)`} />
      <Star x="25" y="100" s={1.4} c="#fde047" />
      <Star x="98" y="85" s={1} c="#fff" />
      <Star x="95" y="170" s={1.2} c="#fde047" />
      <ellipse cx="60" cy="135" rx="30" ry="24" fill="#fff" />
      <circle cx="50" cy="132" r="2.5" fill="#444" />
      <circle cx="70" cy="132" r="2.5" fill="#444" />
      <circle cx="44" cy="140" r="4" fill="#fda4af" />
      <circle cx="76" cy="140" r="4" fill="#fda4af" />
      <path d="M56 140 Q60 145 64 140" fill="none" stroke="#444" strokeWidth="1.6" />
      <text x="60" y="200" textAnchor="middle" fontSize="24" fontWeight="800" fill="#a855f7">Mimi</text>
    </>
  ),
  "rose-gold": (p) => (
    <>
      <defs>
        <linearGradient id={`${p}a`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b76e79" />
          <stop offset="1" stopColor="#e8b4a0" />
        </linearGradient>
      </defs>
      <rect width="120" height="240" fill="#f8f8f8" />
      <Veins stroke="#9ca3af" op="0.35" />
      <text x="60" y="148" textAnchor="middle" fontSize="23" fontWeight="700" fill={`url(#${p}a)`} fontFamily="Georgia, serif">Ananya</text>
      <rect x="30" y="160" width="60" height="1.5" fill={`url(#${p}a)`} />
      <polygon points="60,172 64,178 60,184 56,178" fill={`url(#${p}a)`} />
    </>
  ),

  // ---- extra (deal bundles) ----
  floral: () => (
    <>
      <rect width="120" height="240" fill="#fdf2f8" />
      {[[30, 90, "#f9a8d4"], [90, 120, "#fb7185"], [40, 160, "#c084fc"], [85, 195, "#f472b6"], [28, 215, "#fda4af"]].map(([x, y, c], i) => (
        <g key={i}>
          <ellipse cx={x + 14} cy={y + 14} rx="5" ry="10" fill="#4ade80" transform={`rotate(40 ${x + 14} ${y + 14})`} />
          <Flower x={x} y={y} r={11} c={c} />
        </g>
      ))}
    </>
  ),
};

export const DESIGN_IDS = Object.keys(DESIGNS);

// One phone back: black body, printed design, camera bump top-left.
// hue rotates the design colours so the same art can look different in bundles.
// Camera cut-out per phone brand: iphone | samsung | oppo | google
const lens = { fill: "#18181b", stroke: "#a1a1aa", strokeWidth: 2 };
function Camera({ device }) {
  if (device === "samsung") {
    // three separate vertical lenses
    return (
      <>
        {[24, 46, 68].map((y) => (
          <circle key={y} cx="24" cy={y} r="9" {...lens} />
        ))}
        <circle cx="44" cy="24" r="3" fill="#fde68a" />
      </>
    );
  }
  if (device === "oppo") {
    // big round module with four lenses
    return (
      <>
        <circle cx="38" cy="38" r="28" fill="#0a0a0a" stroke="#52525b" strokeWidth="1.5" />
        {[[28, 28], [48, 28], [28, 48], [48, 48]].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="7" {...lens} />
        ))}
      </>
    );
  }
  if (device === "google") {
    // full-width camera bar
    return (
      <>
        <rect x="0" y="30" width="120" height="30" fill="#0a0a0a" stroke="#52525b" strokeWidth="1.5" />
        <circle cx="30" cy="45" r="9" {...lens} />
        <circle cx="54" cy="45" r="9" {...lens} />
        <circle cx="86" cy="45" r="4" fill="#fde68a" />
      </>
    );
  }
  // iphone (default): square bump, two lenses + flash
  return (
    <>
      <rect x="10" y="10" width="46" height="50" rx="13" fill="#0a0a0a" stroke="#52525b" strokeWidth="1.5" />
      <circle cx="26" cy="26" r="9" {...lens} />
      <circle cx="26" cy="46" r="9" {...lens} />
      <circle cx="44" cy="22" r="3" fill="#fde68a" />
    </>
  );
}

export function Case({ design = "never-give-up", hue = 0, name, device = "iphone", transform }) {
  const p = useId().replace(/:/g, "");
  const draw = DESIGNS[design] || DESIGNS["never-give-up"];

  return (
    <g transform={transform}>
      <defs>
        <clipPath id={`${p}c`}>
          <rect x="5" y="5" width="110" height="230" rx="20" />
        </clipPath>
      </defs>
      <rect width="120" height="240" rx="25" fill="#111" />
      <g clipPath={`url(#${p}c)`} style={hue ? { filter: `hue-rotate(${hue}deg)` } : undefined}>
        {draw(p, name)}
      </g>
      <rect x="0.75" y="0.75" width="118.5" height="238.5" rx="24" fill="none" stroke="#ffffff30" strokeWidth="1.5" />
      <Camera device={device} />
    </g>
  );
}
