import '../celebration.css'
import { Step } from '../Step'
import { Bunting, Carrier, INK, Neighbour } from './props'

/** The shop card: two shoulders ready on the first step, the crown over them and the street clapping. */
export function IbnBaladThumb() {
  return (
    <svg viewBox="0 0 300 300" width="100%" height="100%" role="img" aria-label="اتنين من الشارع مستنيين يشيلوا الكسبان على منصة الفوز" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <clipPath id="ib-thumb"><rect width="300" height="300" rx="46" /></clipPath>
        <linearGradient id="ib-thumb-sky" x2="0" y2="1"><stop stopColor="#e4572e" /><stop offset="1" stopColor="#ffb44a" /></linearGradient>
      </defs>
      <g clipPath="url(#ib-thumb)">
        <rect width="300" height="300" fill="url(#ib-thumb-sky)" />
        <path d="M-6 306V96H46V130H78V306ZM306 306V84H262V122H224V306Z" fill="#b8402a" />
        <path d="M8 118H28V146H8ZM8 170H28V198H8ZM270 108H290V136H270ZM270 164H290V192H270ZM48 156H64V182H48ZM238 148H254V174H238Z" fill="#ffd98a" />
        <g transform="translate(-8 4) scale(1.05 .8)"><Bunting w={150} /></g>
        <g transform="translate(150 4) scale(1.05 .8)"><Bunting w={150} /></g>
        <Step y={232} ink={INK} />
        <g transform="translate(62 236) rotate(-5) scale(1.12)"><Neighbour i={1} k="t" /></g>
        <g transform="translate(238 236) rotate(5) scale(1.12)"><Neighbour i={0} k="t" /></g>
        <g transform="translate(110 236) scale(1.02)"><Carrier side={-1} /></g>
        <g transform="translate(190 236) scale(1.02)"><Carrier side={1} /></g>
        <g transform="translate(150 74) rotate(-6) scale(.78)" stroke={INK} strokeWidth="6">
          <path d="M-34 14L-40 -22L-18 -6L0 -34L18 -6L40 -22L34 14Z" fill="#f9e900" />
          <path d="M-32 27H32" strokeWidth="8" />
        </g>
      </g>
      <rect x="2" y="2" width="296" height="296" rx="44" fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  )
}
