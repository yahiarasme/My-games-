import '../celebration.css'
import { Step } from '../Step'
import { INK, Rope, SKIN } from './props'

/** The shop card: the other hand, out of its rope at last. */
export function OneHandThumb() {
  return (
    <svg viewBox="0 0 300 300" width="100%" height="100%" role="img" aria-label="إيد بتفك الحبل على منصة الفوز" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <clipPath id="oh-thumb"><rect width="300" height="300" rx="46" /></clipPath>
        <linearGradient id="oh-thumb-wall" x2="0" y2="1"><stop stopColor="#1f7a5c" /><stop offset="1" stopColor="#3fb98a" /></linearGradient>
        <radialGradient id="oh-thumb-glow"><stop stopColor="#fff3b8" stopOpacity=".9" /><stop offset="1" stopColor="#ffe98a" stopOpacity="0" /></radialGradient>
      </defs>
      <g clipPath="url(#oh-thumb)">
        <rect width="300" height="300" fill="url(#oh-thumb-wall)" />
        <circle cx="150" cy="110" r="150" fill="url(#oh-thumb-glow)" />
        <Step y={238} ink={INK} />
        <g transform="translate(150 238) rotate(-5)" stroke={INK} strokeWidth="7">
          <path d="M-40 0L-36 -58H36L40 0Z" fill="#fff" />
          <path d="M-38 -22H38M-37 -42H37" stroke="#d6404a" strokeWidth="9" strokeLinecap="butt" />
          <path d="M-26 -58L-30 -98Q-62 -112 -66 -138Q-62 -152 -48 -144L-32 -126L-40 -182Q-38 -198 -24 -186L-13 -140L-10 -200Q-2 -214 8 -200L10 -140L24 -188Q36 -200 42 -184L32 -132L48 -158Q62 -166 62 -148Q58 -112 34 -92L28 -58Z" fill={SKIN} />
          <path d="M-14 -108Q4 -96 22 -110" fill="none" stroke="#b87a42" strokeWidth="5" />
          <Rope d="M-40 -66Q0 -50 40 -70" />
          <Rope d="M-38 -84Q2 -68 36 -88Q78 -104 86 -74Q92 -48 108 -62" />
          <Rope d="M-36 -74Q-74 -62 -82 -88Q-88 -112 -106 -98" />
        </g>
        <path d="M54 60L42 44M40 92L20 86M246 60L258 44M262 92L282 86" stroke="#fff6c4" strokeWidth="9" />
      </g>
      <rect x="2" y="2" width="296" height="296" rx="44" fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  )
}
