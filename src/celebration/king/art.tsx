import { Crown, Foil, INK, Lion, Throne } from './props'

/** The shop card: the hall, the throne waiting, the crown above it and the lions on guard. */
export function KingThumb() {
  return (
    <svg viewBox="0 0 300 300" width="100%" height="100%" role="img" aria-label="عرش وتاج وأسدين ذهب" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <clipPath id="k-thumb"><rect width="300" height="300" rx="46" /></clipPath>
        <linearGradient id="k-thumb-wall" x2="0" y2="1"><stop stopColor="#1b0a38" /><stop offset="1" stopColor="#4c1e7e" /></linearGradient>
        <radialGradient id="k-thumb-glow" cx=".5" cy=".4" r=".55"><stop stopColor="#ffe9a8" stopOpacity=".95" /><stop offset="1" stopColor="#ffb64a" stopOpacity="0" /></radialGradient>
        <linearGradient id="k-thumb-carpet" x2="0" y2="1"><stop stopColor="#7a1230" /><stop offset="1" stopColor="#a31a40" /></linearGradient>
      </defs>
      <Foil />
      <g clipPath="url(#k-thumb)">
        <rect width="300" height="300" fill="url(#k-thumb-wall)" />
        <rect y="238" width="300" height="70" fill="#14062b" />
        <circle cx="150" cy="130" r="130" fill="url(#k-thumb-glow)" />
        {[22, 278].map((x) => (
          <g key={x}>
            <rect x={x - 17} y="0" width="34" height="240" fill="#6a37ab" stroke={INK} strokeWidth="4" />
            <rect x={x - 22} y="0" width="44" height="16" fill="url(#k-foil)" stroke={INK} strokeWidth="4" />
            <path d={`M${x - 8} 20V232M${x + 4} 20V232`} stroke="#fff" strokeOpacity=".15" strokeWidth="3" />
          </g>
        ))}
        <path d="M-30 -10Q30 40 60 70Q90 18 150 12Q210 18 240 70Q270 40 330 -10Z" fill="#8a1a3d" stroke={INK} strokeWidth="4" />
        <path d="M120 238L180 238L260 300H40Z" fill="url(#k-thumb-carpet)" stroke={INK} strokeWidth="4" />
        <path d="M122 238L48 300M178 238L252 300" stroke="url(#k-foil)" strokeWidth="6" fill="none" />
        <g transform="translate(150 250) scale(.62)"><Throne /></g>
        <g transform="translate(58 256) scale(.62)"><Lion /></g>
        <g transform="translate(242 256) scale(-.62 .62)"><Lion /></g>
        <circle cx="150" cy="86" r="62" fill="url(#k-thumb-glow)" />
        <g transform="translate(150 124) rotate(-5) scale(.98)"><Crown /></g>
        <path d="M60 70L64 80L74 80L66 86L69 96L60 90L51 96L54 86L46 80L56 80ZM236 52L239 59L246 59L240 63L242 70L236 66L230 70L232 63L226 59L233 59Z" fill="#fff6c4" stroke="#d99a1a" strokeWidth="1.5" />
      </g>
    </svg>
  )
}
