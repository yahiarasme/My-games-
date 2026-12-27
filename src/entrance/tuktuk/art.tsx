import { useId } from 'react'
import { CarBack, CarFront, INK, ORANGE, Orange, Puff, SUN, TEAL, YELLOW } from './props'
import './art.css'

/** The shop card: nose first, one wheel up, and the alley's oranges in the air. */
export function TuktukThumb() {
  const id = useId()
  return (
    <svg viewBox="0 0 160 160" width="100%" height="100%" aria-hidden>
      <defs>
        <clipPath id={id + 'card'}><rect x="3" y="3" width="154" height="154" rx="30" /></clipPath>
        <linearGradient id={id + 'sky'} x2="0" y2="1"><stop stopColor="#ff8a24" /><stop offset=".7" stopColor="#ffd34a" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}card)`}>
        <rect width="160" height="160" fill={`url(#${id}sky)`} />
        <g transform="translate(80 92)" fill="#fff3a0" opacity=".6">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 0L-11 -140H11Z" transform={`rotate(${i * 30 + 10})`} />)}</g>
        <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
          <path d="M-4 118L56 96V74L30 36L-4 20Z" fill="#14a39c" /><path d="M164 118L104 96V70L132 32L164 14Z" fill="#d9487a" />
          <path d="M-4 164V118L56 96H104L164 118V164Z" fill="#8a4350" />
          <path d="M6 44L18 51V74L6 72ZM28 56L38 62V80L28 78ZM154 40L143 47V72L154 70ZM132 54L122 60V79L132 77Z" fill="#ffe28a" />
        </g>
        <path d="M66 112L54 160M94 112L106 160" stroke="#ffc98a" strokeWidth="3" strokeDasharray="7 7" />
        <g className="tuk-thumb-dust"><g transform="translate(24 143) scale(.55)"><Puff /></g><g transform="translate(141 146) scale(.5)"><Puff tone={1} /></g></g>
        <g transform="translate(80 150) rotate(-7)"><g className="tuk-thumb-car"><g transform="scale(.405)"><CarBack /><CarFront id={id} /></g></g></g>
        <g transform="translate(19 101) scale(.62)"><Orange /></g><g transform="translate(140 82) rotate(40) scale(.8)"><Orange /></g>
        <path d="M16 78l8 5M148 108l-8 5M30 24l5 8" stroke={SUN} strokeWidth="5" strokeLinecap="round" />
      </g>
      <rect x="3" y="3" width="154" height="154" rx="30" fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  )
}

/** A thumb-sized tuk-tuk that toots beside its owner. Drawn for 22 px, not scaled down from the big one. */
export function TuktukBadge() {
  return (
    <svg viewBox="0 0 42 42" width="22" height="22" aria-hidden className="tuk-badge">
      <g className="tuk-badge-car" stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <path d="M7 30V38H13V30ZM29 30V38H35V30Z" fill={INK} />
        <path d="M7 12H35L37 33Q21 38 5 33Z" fill="#2f6bec" />
        <path d="M10 13H32L33 23H9Z" fill="#fff1d6" />
        <path d="M5 13Q4 4 12 4H30Q38 4 37 13Q21 9 5 13Z" fill={YELLOW} />
        <path d="M14 17L18 19M28 17L24 19" /><path d="M17 31H25" stroke={ORANGE} strokeWidth="4" />
        <circle cx="11" cy="29" r="3.6" fill={SUN} strokeWidth="2.5" /><circle cx="31" cy="29" r="3.6" fill={SUN} strokeWidth="2.5" />
      </g>
      <path className="tuk-badge-lamp" d="M2 25L-2 22M2 32L-3 34M40 25L44 22M40 32L45 34" stroke={TEAL} strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
