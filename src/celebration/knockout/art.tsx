import '../celebration.css'
import { Step } from '../Step'
import { BLUE, Glove, Gold, INK, Plate, Post, RED } from './props'

/** The shop card: the first step roped off, and the belt hanging over it. */
export function KnockoutThumb() {
  return (
    <svg viewBox="0 0 300 300" width="100%" height="100%" role="img" aria-label="حزام البطولة فوق حلبة على منصة الفوز" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <clipPath id="ko-thumb"><rect width="300" height="300" rx="46" /></clipPath>
        <linearGradient id="ko-thumb-wall" x2="0" y2="1"><stop stopColor="#141c40" /><stop offset="1" stopColor="#4a2a7c" /></linearGradient>
        <linearGradient id="ko-thumb-cone" x2="0" y2="1"><stop stopColor="#fff9d8" stopOpacity=".6" /><stop offset="1" stopColor="#fff5b8" stopOpacity=".05" /></linearGradient>
      </defs>
      <g clipPath="url(#ko-thumb)">
        <Gold />
        <rect width="300" height="300" fill="url(#ko-thumb-wall)" />
        <path d="M110 -10H190L262 226H38Z" fill="url(#ko-thumb-cone)" />
        <Step y={232} ink={INK} />
        <g stroke={INK} strokeWidth="5"><path d="M38 218H262V244H38Z" fill="#fff" /><path d="M38 232H262V244H38Z" fill={BLUE} /></g>
        <g transform="translate(56 222) scale(2)"><Post tint={RED} /></g>
        <g transform="translate(244 222) scale(2)"><Post tint={BLUE} /></g>
        {[124, 156, 188].map((y, i) => (
          <g key={y} fill="none"><path d={`M56 ${y}Q150 ${y + 12} 244 ${y}`} stroke={INK} strokeWidth="13" /><path d={`M56 ${y}Q150 ${y + 12} 244 ${y}`} stroke={[RED, '#fff', BLUE][i]} strokeWidth="6" /></g>
        ))}
        <g transform="translate(150 112)">
          <path d="M-92 60Q0 -94 92 60" fill="none" stroke={INK} strokeWidth="44" />
          <path d="M-92 60Q0 -94 92 60" fill="none" stroke="#7a1d2b" strokeWidth="32" />
          {[-1, 1].map((s) => <g key={s} transform={`translate(${s * 62} 12) rotate(${s * 46})`}><rect x="-17" y="-20" width="34" height="40" rx="8" fill="url(#ko-gold)" stroke={INK} strokeWidth="5" /></g>)}
          <g transform="translate(0 -18) scale(2.35)"><Plate /></g>
          {[-1, 1].map((s) => <g key={s} transform={`translate(${s * 88} 88) rotate(${s * -152}) scale(1.45)`}><Glove /></g>)}
        </g>
        <path d="M46 52L52 40L58 52L70 58L58 64L52 76L46 64L34 58ZM246 40L250 31L254 40L263 44L254 48L250 57L246 48L237 44Z" fill="#fff" stroke="#ffd23f" strokeWidth="2" />
      </g>
      <rect x="2" y="2" width="296" height="296" rx="44" fill="none" stroke={INK} strokeWidth="5" />
    </svg>
  )
}
