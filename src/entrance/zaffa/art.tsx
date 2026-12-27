import { useId } from 'react'
import { STAR } from '../shapes'
import { CREAM, GOLD, Hand, INK, Mizmar, RED, SUN, Tabla, TablaHead, TablaSkin, Tarboosh, Tassel, TEAL } from './props'
import './art.css'

const BULBS = [[10, 34, RED], [31, 47, SUN], [54, 55, TEAL], [80, 59, '#ff6fae'], [106, 57, SUN], [130, 48, TEAL], [150, 34, RED]] as const

/** The shop card: the drum mid-beat, the pipe answering, and the hat waiting for the player. */
export function ZaffaThumb() {
  const id = useId()
  return (
    <svg viewBox="0 0 160 160" width="100%" height="100%" aria-hidden className="zaffa-thumb">
      <defs>
        <clipPath id={id + 'card'}><rect x="3" y="3" width="154" height="154" rx="30" /></clipPath>
        <linearGradient id={id + 'sky'} x2="0" y2="1"><stop stopColor="#3b1470" /><stop offset=".55" stopColor="#d32a56" /><stop offset="1" stopColor="#ff9d2e" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}card)`}>
        <rect width="160" height="160" fill={`url(#${id}sky)`} />
        <g transform="translate(80 104)" fill={SUN} opacity=".42">
          {Array.from({ length: 10 }, (_, i) => <path key={i} d="M0 0L-13 -140H13Z" transform={`rotate(${i * 36 + 12})`} />)}
        </g>
        {/* Tent valance */}
        <g stroke={INK} strokeWidth="3.5">
          {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${i * 32 - 14} -6V17Q${i * 32 + 2} 37 ${i * 32 + 18} 17V-6Z`} fill={i % 2 ? TEAL : RED} />)}
          {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${i * 32 + 2} 8L${i * 32 + 8} 15L${i * 32 + 2} 22L${i * 32 - 4} 15Z`} fill={SUN} strokeWidth="2" />)}
        </g>
        <path d="M-4 26Q76 88 166 24" fill="none" stroke={INK} strokeWidth="3" />
        {BULBS.map(([x, y, fill], i) => (
          <g key={x} className="zaffa-bulb" style={{ animationDelay: `${i * 0.16}s` }}>
            <circle cx={x} cy={y + 5} r="10" fill={fill} opacity=".4" />
            <path d={`M${x - 3} ${y - 4}h6v4q4 3 3 8q-2 5 -6 5t-6 -5q-1 -5 3 -8Z`} fill={fill} stroke={INK} strokeWidth="2.5" />
          </g>
        ))}
        <g transform="translate(106 99) rotate(-52) scale(.56)"><Mizmar /></g>
        <g transform="translate(60 109) rotate(-9)">
          <g className="zaffa-drum">
            <g transform="scale(.56)">
              <Tabla id={id} /><TablaHead /><g transform="translate(0 -91)"><TablaSkin /></g>
            </g>
            <g transform="translate(-20 -65) scale(.5)"><g className="zaffa-hand"><Hand sleeve={TEAL} /></g></g>
          </g>
        </g>
        <g transform="translate(119 148) rotate(9) scale(1.12)"><Tarboosh /><g transform="translate(3 -31)"><g className="zaffa-tassel"><Tassel /></g></g></g>
        <g fill={SUN} stroke={INK} strokeWidth="4">
          <path d={STAR} transform="translate(22 78) scale(.45) rotate(-12)" /><path d={STAR} transform="translate(142 84) scale(.4) rotate(16)" />
        </g>
        <path d="M95 74l6 4M20 126l7 -5M89 145l6 5M139 116l8 -3" stroke={CREAM} strokeWidth="5" strokeLinecap="round" />
      </g>
      <rect x="3" y="3" width="154" height="154" rx="30" fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  )
}

/** A thumb-sized tabla that keeps the beat beside its owner. Drawn for 21 px, not scaled down from the big one. */
export function TablaBadge() {
  return (
    <svg viewBox="0 0 42 42" width="22" height="22" aria-hidden className="tabla-badge">
      <g className="tabla-drum" stroke={INK} strokeWidth="3" strokeLinejoin="round">
        <path d="M8 12C8 23 16 24 16 29L12 38H30L26 29C26 24 34 23 34 12Z" fill={TEAL} />
        <path d="M14 21L21 27L28 21" fill="none" stroke={SUN} strokeWidth="3" />
        <path d="M12 38H30L28 33H14Z" fill={GOLD} />
        <ellipse className="tabla-skin" cx="21" cy="12" rx="14" ry="5.5" fill={CREAM} />
      </g>
      <path className="tabla-tap" d="M5 6L2 2M21 3V-1M37 6L40 2" stroke={SUN} strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
