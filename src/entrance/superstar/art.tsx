import { useId } from 'react'
import { CREAM, FlashDish, GOLD, GoldStar, INK, PLUM, Pop, PressCamera, STAR5, SUN, WINE } from './props'
import './art.css'

/** The shop card: opening night, one star on the carpet and one camera that cannot believe its luck. */
export function SuperstarThumb() {
  const id = useId()
  return (
    <svg viewBox="0 0 160 160" width="100%" height="100%" aria-hidden className="superstar-thumb">
      <defs>
        <clipPath id={id + 'card'}><rect x="3" y="3" width="154" height="154" rx="30" /></clipPath>
        <linearGradient id={id + 'sky'} x2="0" y2="1"><stop stopColor="#1f1257" /><stop offset=".7" stopColor="#7c2a92" /><stop offset="1" stopColor="#ff7a4a" /></linearGradient>
        <linearGradient id={id + 'rug'} x2="0" y2="1"><stop stopColor="#ff6a5c" /><stop offset="1" stopColor="#c01439" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}card)`}>
        <rect width="160" height="160" fill={`url(#${id}sky)`} />
        <g transform="translate(80 74)" fill="#ffe98a" opacity=".5">{Array.from({ length: 10 }, (_, i) => <path key={i} d="M0 0L-12 -130H12Z" transform={`rotate(${i * 36})`} />)}</g>
        <path d="M0 116H160V160H0Z" fill="#3b1250" stroke={INK} strokeWidth="4" />
        <path d="M66 112H94L130 164H30Z" fill={GOLD} stroke={INK} strokeWidth="4" strokeLinejoin="round" /><path d="M69 112H91L120 164H40Z" fill={`url(#${id}rug)`} />
        <ellipse cx="80" cy="124" rx="34" ry="8" fill="#fff2b0" opacity=".65" />
        <g transform="translate(80 76)"><g className="star-hero"><g transform="scale(2.050)"><GoldStar edge={2.200} /></g></g></g>
        {/* Velvet, tied back with gold */}
        {[0, 1].map((s) => (
          <g key={s} transform={s ? 'translate(160 0) scale(-1 1)' : undefined} stroke={INK} strokeWidth="4" strokeLinejoin="round">
            <g className={s ? 'star-sway-r' : 'star-sway-l'}>
              <path d="M-6 10H54Q50 62 18 92Q26 122 22 170H-6Z" fill={WINE} />
              <path d="M12 12Q14 60 4 90M30 12Q28 58 11 90M42 12Q38 56 14 92" fill="none" stroke={PLUM} strokeWidth="5" /><path d="M21 14Q20 54 8 84" fill="none" stroke="#ef5a7a" strokeWidth="4" strokeLinecap="round" />
              <path d="M6 100Q10 128 7 160" stroke={PLUM} strokeWidth="5" />
              <path d="M-4 86Q10 98 22 86L25 95Q10 108 -4 96Z" fill={GOLD} /><path d="M17 96L13 116H24L22 95Z" fill={SUN} strokeWidth="3" />
            </g>
          </g>
        ))}
        <path d="M-4 -4H164V20Q144 40 122 22Q102 42 80 22Q58 42 38 22Q16 40 -4 20Z" fill="#b01c46" stroke={INK} strokeWidth="4" /><path d="M-4 17Q16 36 38 19Q58 38 80 19Q102 38 122 19Q144 36 164 17" fill="none" stroke={GOLD} strokeWidth="5" />
        <path d="M-4 -4H164V13H-4Z" fill={GOLD} stroke={INK} strokeWidth="4" />
        {Array.from({ length: 9 }, (_, i) => (
          <g key={i} transform={`translate(${16 + i * 16} 7.500)`}><circle r="5" fill="#8a4a16" stroke={INK} strokeWidth="2" /><circle className="star-lamp" style={{ animationDelay: `${(i % 3) * -0.4}s` }} r="4.500" fill="#fffbd0" /></g>
        ))}
        <g transform="translate(31 132) rotate(-20) scale(.72)">
          <g transform="translate(-6 -62)"><FlashDish /><g className="star-snap"><Pop /></g></g><PressCamera />
        </g>
        <g fill="#fff8d0"><path d="M118 52Q119 58 125 59Q119 60 118 66Q117 60 111 59Q117 58 118 52ZM128 98Q129 103 134 104Q129 105 128 110Q127 105 122 104Q127 103 128 98Z" /></g>
        <path d={STAR5} transform="translate(126 134) scale(.5) rotate(14)" fill={SUN} stroke={INK} strokeWidth="7" strokeLinejoin="round" /><path d="M60 40l-6 -5" stroke={CREAM} strokeWidth="4" strokeLinecap="round" />
      </g>
      <rect x="3" y="3" width="154" height="154" rx="30" fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  )
}

/** Drawn for 22 px: one gold star, foil and all. */
export function SuperstarBadge() {
  const id = useId()
  return (
    <svg viewBox="-24 -24 48 48" width="23" height="23" aria-hidden className="overflow-visible">
      <defs><clipPath id={id}><path d={STAR5} transform="scale(1.100)" /></clipPath></defs>
      <g className="star-spin">
        <g transform="scale(1.100)"><GoldStar edge={3} /></g>
        <g clipPath={`url(#${id})`}><path className="star-foil" d="M-7 -30H3L-9 30H-19Z" fill="#fff" /></g>
      </g>
    </svg>
  )
}
