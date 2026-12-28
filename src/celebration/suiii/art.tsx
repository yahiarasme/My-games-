import { Ball, CrowdRow, GOLD, GRASS_A, GRASS_B, INK, Tower } from './props'

/** The shop card: night, floodlights, a packed stand, the pitch, and the ball that is about to leave it. */
export function SuiiiThumb() {
  return (
    <svg viewBox="0 0 300 300" width="100%" height="100%" role="img" aria-label="استاد بالليل وكورة" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <clipPath id="su-thumb"><rect width="300" height="300" rx="46" /></clipPath>
        <linearGradient id="su-thumb-sky" x2="0" y2="1"><stop stopColor="#060f26" /><stop offset="1" stopColor="#164272" /></linearGradient>
        <linearGradient id="su-thumb-cone" x2="0" y2="1"><stop stopColor="#fff9d8" stopOpacity=".6" /><stop offset="1" stopColor="#fff5b8" stopOpacity=".02" /></linearGradient>
        <radialGradient id="su-thumb-burst" cx=".5" cy=".5"><stop stopColor="#fff2a8" stopOpacity=".9" /><stop offset="1" stopColor="#ffd23f" stopOpacity="0" /></radialGradient>
      </defs>
      <g clipPath="url(#su-thumb)">
        <rect width="300" height="300" fill="url(#su-thumb-sky)" />
        <path d="M30 80L-30 300H110ZM270 80L190 300H330Z" fill="url(#su-thumb-cone)" />
        <g transform="translate(46 150) scale(.8)"><Tower k={0} /></g>
        <g transform="translate(254 150) scale(.8)"><Tower k={1} /></g>
        <g transform="translate(0 -52) scale(1)"><CrowdRow row={5} count={14} size={0.9} y={160} /></g>
        <g transform="translate(0 -12)"><CrowdRow row={6} count={11} size={1.1} y={176} /></g>
        <rect y="206" width="300" height="100" fill={GRASS_B} />
        <rect y="238" width="300" height="26" fill={GRASS_A} />
        <path d="M0 206H300" stroke="#d9f5de" strokeWidth="4" opacity=".7" />
        <ellipse cx="150" cy="276" rx="132" ry="26" fill="none" stroke="#d9f5de" strokeWidth="4" opacity=".6" />
        <circle cx="150" cy="150" r="130" fill="url(#su-thumb-burst)" />
        <g transform="translate(150 176) rotate(-14)"><Ball r={50} /></g>
        <g fontFamily="Rakkas, sans-serif" fontSize="62" textAnchor="middle" paintOrder="stroke" stroke={INK} strokeWidth="12" fill={GOLD}>
          <text x="150" y="104" transform="rotate(-4 150 90)">SUIII</text>
        </g>
        <path d="M60 44L64 52L72 52L66 58L68 66L60 61L52 66L54 58L48 52L56 52Z M244 52L247 58L254 58L249 63L251 70L244 66L237 70L239 63L234 58L241 58Z" fill="#fff6c4" stroke="#d28d0b" strokeWidth="1.5" />
      </g>
    </svg>
  )
}
