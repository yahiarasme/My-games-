import '../celebration.css'
import { Step } from '../Step'
import { Crown, Foil, INK, Throne } from './props'

/** The shop card: the throne waiting on the first step, the cloth over its edge and the crown above it. */
export function KingThumb() {
  return (
    <svg viewBox="0 0 300 300" width="100%" height="100%" role="img" aria-label="عرش وتاج على منصة الفوز" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <clipPath id="k-thumb"><rect width="300" height="300" rx="46" /></clipPath>
        <linearGradient id="k-thumb-wall" x2="0" y2="1"><stop stopColor="#32125f" /><stop offset="1" stopColor="#6a37ab" /></linearGradient>
        <radialGradient id="k-thumb-glow"><stop stopColor="#ffe9a8" stopOpacity=".95" /><stop offset="1" stopColor="#ffb64a" stopOpacity="0" /></radialGradient>
      </defs>
      <Foil />
      <g clipPath="url(#k-thumb)">
        <rect width="300" height="300" fill="url(#k-thumb-wall)" />
        <circle cx="150" cy="120" r="150" fill="url(#k-thumb-glow)" />
        <Step y={232} ink={INK} />
        <g stroke={INK} strokeWidth="5">
          <path d="M50 222H250V246Q234 264 217 246Q200 264 183 246Q167 264 150 246Q133 264 117 246Q100 264 83 246Q66 264 50 246Z" fill="#a31a40" />
          <path d="M50 246Q66 264 83 246Q100 264 117 246Q133 264 150 246Q167 264 183 246Q200 264 217 246Q234 264 250 246" fill="none" stroke="#ffd650" strokeWidth="6" />
        </g>
        <g transform="translate(150 228) scale(.7 .5)"><Throne /></g>
        <g transform="translate(150 118) rotate(-5) scale(1.12)"><Crown /></g>
        <path d="M46 66L50 76L60 76L52 82L55 92L46 86L37 92L40 82L32 76L42 76ZM252 96L255 103L262 103L256 107L258 114L252 110L246 114L248 107L242 103L249 103Z" fill="#fff6c4" stroke="#d99a1a" strokeWidth="1.5" />
      </g>
      <rect x="2" y="2" width="296" height="296" rx="44" fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  )
}
