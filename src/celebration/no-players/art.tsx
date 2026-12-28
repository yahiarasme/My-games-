import { Chair, CREAM, Fan, Front, Glass, INK, Table, TEAL, TERRA } from './props'

/** The shop card: a man who has seen it all, crossed legs, paper up, tea beside him, and the old fan doing its best. */
export function NoPlayersThumb() {
  return (
    <svg viewBox="0 0 300 300" width="100%" height="100%" role="img" aria-label="كرسي قهوة بلاستيك وكباية شاي ومروحة قديمة" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <clipPath id="np-thumb"><rect width="300" height="300" rx="46" /></clipPath>
        <linearGradient id="np-thumb-wall" x2="0" y2="1"><stop stopColor="#fbe0a8" /><stop offset="1" stopColor="#efb572" /></linearGradient>
        <radialGradient id="np-thumb-sun" cx=".25" cy=".1"><stop stopColor="#fff6c4" stopOpacity=".9" /><stop offset="1" stopColor="#ffe08a" stopOpacity="0" /></radialGradient>
      </defs>
      <g clipPath="url(#np-thumb)">
        <rect width="300" height="300" fill="url(#np-thumb-wall)" />
        <rect y="190" width="300" height="40" fill={TEAL} />
        <path d="M0 190H300" stroke={INK} strokeWidth="5" />
        <rect y="230" width="300" height="80" fill="#f0d9ae" />
        <path d="M0 230H300" stroke={INK} strokeWidth="6" />
        <path d="M-10 262L40 238L90 262L140 238L190 262L240 238L290 262M20 290L70 266L120 290L170 266L220 290L270 266" fill="none" stroke={TERRA} strokeWidth="9" opacity=".75" />
        <circle cx="52" cy="40" r="150" fill="url(#np-thumb-sun)" />
        <path d="M232 -10V50" stroke={INK} strokeWidth="3.5" />
        <circle cx="232" cy="66" r="30" fill={CREAM} opacity=".5" />
        <path d="M226 50H238L237 58H227Z" fill="#6c4a2b" stroke={INK} strokeWidth="3" />
        <path d="M228 58Q216 64 220 76Q224 88 232 88Q240 88 244 76Q248 64 236 58Z" fill="#fff3a0" stroke={INK} strokeWidth="3.5" />

        <g transform="translate(264 270) scale(.62)"><Fan /></g>
        <g transform="translate(88 266) scale(.8)"><Chair /></g>
        {/* The man: shirt, paper in front of everything, one leg over the other knee */}
        <g stroke={INK} strokeWidth="4.5">
          <path d="M70 232L72 262Q76 270 90 268H92L96 232Z" fill="#5d6f94" />
          <path d="M66 258Q62 272 74 274H92Q100 272 98 264L90 258Z" fill="#2f6fd1" />
          <path d="M108 222H162L158 232H112Z" fill="#5d6f94" />
          <path d="M162 222L156 224L110 220L112 238L158 238Z" fill="#5d6f94" />
          <path d="M150 218L168 224L172 236L156 240Z" fill="#5d6f94" />
          <path d="M60 154Q76 140 100 140Q124 140 140 154L136 224Q100 236 64 224Z" fill="#8fd1b8" />
          <path d="M66 176H134M66 196H134M67 214H133" stroke="#5fb092" strokeWidth="3" fill="none" opacity=".8" />
          <path d="M148 224Q170 220 172 240Q182 244 172 256H160Q152 252 152 244Z" fill="#2f6fd1" />
        </g>
        <g transform="translate(100 70)">
          <path d="M-52 4H52L48 98H-48Z" fill="#efe6cf" stroke={INK} strokeWidth="5" />
          <g transform="translate(0 0) scale(.95 .98)"><Front /></g>
        </g>
        <g stroke={INK} strokeWidth="4.5">
          <path d="M52 140Q40 150 50 170Q60 176 70 170L72 150Z" fill="#e8b27a" />
          <path d="M148 140Q160 150 150 170Q140 176 130 170L128 150Z" fill="#e8b27a" />
        </g>

        <g transform="translate(206 266) scale(.62)"><Table /></g>
        <g transform="translate(212 171) scale(.8)"><Glass k="th" /></g>
        <path d="M206 140Q214 128 206 116Q198 104 208 94M222 142Q230 128 224 118Q216 106 226 96" fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="5" />
      </g>
      <rect x="2" y="2" width="296" height="296" rx="44" fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  )
}
