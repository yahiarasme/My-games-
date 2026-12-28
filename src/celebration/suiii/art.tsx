import '../celebration.css'
import { Step } from '../Step'
import { Ball, GOLD, INK } from './props'

/** The shop card: the first step turned into a pitch, the ball on it, and the word the whole stand knows. */
export function SuiiiThumb() {
  return (
    <svg viewBox="0 0 300 300" width="100%" height="100%" role="img" aria-label="كورة على منصة الفوز" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <clipPath id="su-thumb"><rect width="300" height="300" rx="46" /></clipPath>
        <linearGradient id="su-thumb-sky" x2="0" y2="1"><stop stopColor="#0c5f63" /><stop offset="1" stopColor="#18a39b" /></linearGradient>
        <linearGradient id="su-thumb-cone" x2="0" y2="1"><stop stopColor="#fff9d8" stopOpacity=".65" /><stop offset="1" stopColor="#fff5b8" stopOpacity=".08" /></linearGradient>
      </defs>
      <g clipPath="url(#su-thumb)">
        <rect width="300" height="300" fill="url(#su-thumb-sky)" />
        <path d="M-40 -10H50L176 220H118ZM340 -10H250L124 220H182Z" fill="url(#su-thumb-cone)" />
        <Step y={216} ink={INK} />
        <path d="M52 206Q66 192 82 206Q96 190 114 206Q132 192 150 206Q168 190 186 206Q204 192 218 206Q234 190 248 206V232H52Z" fill="#2f9e4f" stroke={INK} strokeWidth="6" />
        <ellipse cx="150" cy="206" rx="104" ry="17" fill="none" stroke="#fff" strokeWidth="6" opacity=".85" />
        <g transform="translate(150 158) rotate(-14)"><Ball r={48} /></g>
        {[[42, 150, 20], [70, 122, -30], [250, 146, -24], [228, 118, 34], [30, 104, 60], [270, 100, -50]].map(([x, y, r], i) => (
          <rect key={i} x="-6" y="-10" width="12" height="20" rx="3" transform={`translate(${x} ${y}) rotate(${r})`} fill={['#ff5d8f', GOLD, '#fff', '#ff8a3c'][i % 4]} stroke={INK} strokeWidth="3" />
        ))}
        <text className="cel-word" style={{ fontSize: 86 }} x="150" y="66" transform="rotate(-4 150 66)" stroke={INK} strokeWidth="17" fill={GOLD}>SUIIII</text>
      </g>
      <rect x="2" y="2" width="296" height="296" rx="44" fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  )
}
