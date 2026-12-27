import { useId } from 'react'
import { BOLT, CHROME, CYAN, Flame, INK, PINK, RED, SideBike, Smoke, SUN, TYRE, VIOLET } from './props'
import './art.css'

/** The shop card: one wheel on the road and no plan for the other. */
export function BikerThumb() {
  const id = useId()
  return (
    <svg viewBox="0 0 160 160" width="100%" height="100%" aria-hidden className="biker-thumb">
      <defs>
        <clipPath id={id + 'card'}><rect x="3" y="3" width="154" height="154" rx="30" /></clipPath>
        <linearGradient id={id + 'sky'} x2=".5" y2="1"><stop stopColor="#1a1660" /><stop offset=".55" stopColor="#2f4fd0" /><stop offset="1" stopColor="#25c9e6" /></linearGradient>
        <radialGradient id={id + 'glow'}><stop stopColor="#d9fbff" /><stop offset=".4" stopColor={CYAN} stopOpacity=".8" /><stop offset="1" stopColor={VIOLET} stopOpacity="0" /></radialGradient>
      </defs>
      <g clipPath={`url(#${id}card)`}>
        <rect width="160" height="160" fill={`url(#${id}sky)`} />
        <g transform="translate(76 92)" fill={PINK} opacity=".42">{Array.from({ length: 11 }, (_, i) => <path key={i} d="M0 0L-13 -150H13Z" transform={`rotate(${i * 32.7})`} />)}</g>
        <path d="M-4 128H164V170H-4Z" fill="#23285c" stroke={INK} strokeWidth="4" /><path d="M-4 134H164" stroke={SUN} strokeWidth="7" strokeDasharray="15 15" />
        <ellipse cx="66" cy="141" rx="72" ry="12" fill={`url(#${id}glow)`} />
        {([[20, 0.52, -10], [44, 0.42, 4], [122, 0.4, 0], [144, 0.52, 10]] as const).map(([x, s, a], i) => (
          <g key={x} transform={`translate(${x} 142) rotate(${a}) scale(${s})`}><g className="bk-lick" style={{ animationDelay: `${i * -0.23}s` }}><Flame /></g></g>
        ))}
        <g className="bk-zap"><path d={BOLT} transform="translate(27 38) rotate(-12) scale(.72)" fill={SUN} stroke={INK} strokeWidth="6.500" strokeLinejoin="round" /></g>
        <g className="bk-zap" style={{ animationDelay: '-1.300s' }}><path d={BOLT} transform="translate(135 104) rotate(14) scale(.6)" fill={CYAN} stroke={INK} strokeWidth="7" strokeLinejoin="round" /></g>
        <g className="bk-lift">
          <g transform="translate(46 118) scale(.475)"><SideBike rider={false} /></g>
        </g>
        <g transform="translate(20 134) scale(.33)"><Smoke tone={0} /></g><g transform="translate(6 122) scale(.27)"><g className="bk-roll"><Smoke tone={1} /></g></g><g transform="translate(37 142) scale(.24)"><Smoke tone={2} /></g>
        <path d="M112 24H146M124 34H152M8 74H28" stroke="#d9fbff" strokeWidth="4" strokeLinecap="round" />
      </g>
      <rect x="3" y="3" width="154" height="154" rx="30" fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  )
}

/** Drawn for 22 px: two wheels, a red tank and an attitude. */
export function BikerBadge() {
  return (
    <svg viewBox="0 0 48 44" width="24" height="22" aria-hidden className="biker-badge overflow-visible">
      <g className="bk-puff"><path d="M3 33Q-3 31 0 26Q0 21 5 22Q10 19 11 25Q14 31 8 33Z" fill="#fff" stroke={INK} strokeWidth="2.500" /></g>
      <g className="bk-shiver"><g className="bk-pop" stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="11" cy="32" r="8" fill={CHROME} stroke={TYRE} strokeWidth="5" /><circle cx="37" cy="32" r="8" fill={CHROME} stroke={TYRE} strokeWidth="5" />
        <path d="M37 32L31 12L26 9" fill="none" strokeWidth="5" /><path d="M37 32L31 12" fill="none" stroke={CHROME} strokeWidth="2" />
        <path d="M11 32L18 26H28" fill="none" strokeWidth="6" /><path d="M8 33H22" stroke={INK} strokeWidth="6" /><path d="M8 33H22" stroke={SUN} strokeWidth="2.500" />
        <path d="M4 19Q12 15 18 18Q22 11 31 14L31 23Q24 28 15 25Q8 22 4 19Z" fill={RED} /><path d="M22 17Q25 15 28 16" stroke="#ffb0a4" strokeWidth="2.500" fill="none" />
        <circle cx="35" cy="15" r="4" fill={SUN} />
      </g></g>
    </svg>
  )
}
