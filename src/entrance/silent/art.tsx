import { useId } from 'react'
import { CoatDetail, Coat, GLINT, GOLD, LAMP, NIGHT, Puff, RIM, Shades } from './props'
import './art.css'

/** The shop card: a face nobody can see, under a light it did not ask for. */
export function SilentThumb() {
  const id = useId()
  return (
    <svg viewBox="0 0 160 160" width="100%" height="100%" aria-hidden className="silent-thumb">
      <defs>
        <clipPath id={id + 'card'}><rect x="3" y="3" width="154" height="154" rx="30" /></clipPath>
        <linearGradient id={id + 'beam'} x2="0" y2="1"><stop stopColor={LAMP} stopOpacity=".95" /><stop offset="1" stopColor={LAMP} stopOpacity=".18" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}card)`}>
        <rect width="160" height="160" fill="#120f2a" />
        <path d="M0 0H38V160H0ZM122 0H160V160H122Z" fill="#1d1840" />
        <path d="M7 30h23v40H7ZM130 52h23v40h-23Z" fill="#2f2560" /><path d="M7 43h23M7 57h23M18 30v40M130 65h23M130 79h23M141 52v40" stroke="#120f2a" strokeWidth="3" />
        <path d="M66 -4H94L146 164H14Z" fill={`url(#${id}beam)`} />
        <g transform="translate(30 132) scale(.62)"><Puff fill="#2a2156" edge={RIM} /></g>
        <g transform="translate(136 126) scale(.7 .62)"><Puff fill="#2a2156" edge={RIM} /></g>
        <g transform="translate(80 98) scale(.46)"><g fill="#0b0d1e" stroke={NIGHT} strokeWidth="7"><Coat /></g><CoatDetail /></g>
        <path d="M80 27C104 27 112 45 110 64C108 86 96 100 80 100C64 100 52 86 50 64C48 45 56 27 80 27Z" fill="#0b0d1e" stroke={NIGHT} strokeWidth="4" />
        <path d="M54 48Q58 30 80 29Q102 30 106 48" fill="none" stroke={LAMP} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M70 86Q78 82 91 85" fill="none" stroke={RIM} strokeWidth="3.5" strokeLinecap="round" />
        <g transform="translate(80 61) scale(.68)"><Shades id={id + 'lens'} /></g>
        <g transform="translate(108 49)"><path className="silent-glint" d={GLINT} fill="#fff" /></g>
        <g transform="translate(74 158) scale(1.1 .5)"><Puff fill="#1a1536" edge={RIM} /></g>
      </g>
      <rect x="3" y="3" width="154" height="154" rx="30" fill="none" stroke={NIGHT} strokeWidth="5" />
      <rect x="8" y="8" width="144" height="144" rx="25" fill="none" stroke={GOLD} strokeWidth="1.5" opacity=".7" />
    </svg>
  )
}

/** Sunglasses drawn for 21 px: two lenses, a bridge and one slow glint. */
export function ShadesBadge() {
  const id = useId()
  const lenses = <><path d="M3 14H20Q21 27 12 28Q4 28 3 14Z" /><path d="M23 14H40Q39 28 31 28Q22 27 23 14Z" /></>
  return (
    <svg viewBox="0 0 43 42" width="21" height="21" aria-hidden className="shades-badge">
      <defs><clipPath id={id}>{lenses}</clipPath></defs>
      <g fill={NIGHT} stroke={GOLD} strokeWidth="2.6" strokeLinejoin="round">{lenses}<path d="M19 15Q21.5 12 24 15" fill="none" /></g>
      <g clipPath={`url(#${id})`}><path className="shades-sweep" d="M-2 8H7L1 34H-8Z" fill="#fff" /></g>
      <path className="shades-spark" d={GLINT} fill="#fff" />
    </svg>
  )
}
