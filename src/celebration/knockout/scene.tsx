import type { Scene } from '../types'
import '../celebration.css'
import { BLUE, Boxer, Burst, Gold, INK, Plate, Post, RED } from './props'
import { animate, FLASHES, STARS } from './timeline'

const STAR = 'M0 -7L2 -2.2L7 -2.2L3 1L4.6 6L0 3L-4.6 6L-3 1L-7 -2.2L-2 -2.2Z'

function Back() {
  return (
    <>
      <g data-k="mat" stroke={INK} strokeWidth="2.2" strokeLinejoin="round">
        <path d="M-50 -4H50V9H-50Z" fill="#fff" />
        <path d="M-50 3H50V9H-50Z" fill={BLUE} />
      </g>
      {[0, 1].map((i) => <g key={i} data-k={'post' + i}><Post tint={i ? BLUE : RED} /></g>)}
      {[0, 1, 2].map((i) => (
        <g key={i} fill="none" strokeLinecap="round">
          <path data-k={'line' + i} stroke={INK} strokeWidth="6" />
          <path data-k={'cord' + i} stroke={[RED, '#fff', BLUE][i]} strokeWidth="2.8" />
        </g>
      ))}
      <g data-k="body"><Boxer /></g>
    </>
  )
}

function Front() {
  return (
    <>
      <Gold />
      <g data-k="belt" opacity="0">
        <path data-k="strapA" fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" />
        <path data-k="strapB" fill="none" stroke="#7a1d2b" strokeWidth="11" strokeLinecap="round" />
        {[0, 1].map((i) => <g key={i} data-k={'stud' + i}><rect x="-7" y="-7.5" width="14" height="15" rx="3.5" fill="url(#ko-gold)" stroke={INK} strokeWidth="2.2" /></g>)}
        <g data-k="plate"><Plate /></g>
      </g>
      {[0, 1, 2].map((i) => <g key={i} data-k={'burst' + i} opacity="0"><Burst /></g>)}
      {Array.from({ length: STARS }, (_, i) => <path key={i} data-k={'star' + i} d={STAR} fill="#ffe04a" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" opacity="0" />)}
      {Array.from({ length: FLASHES }, (_, i) => <path key={i} data-k={'flash' + i} d="M0 -12L2.5 -2.5L12 0L2.5 2.5L0 12L-2.5 2.5L-12 0L-2.5 -2.5Z" fill="#fff" stroke="#ffd23f" strokeWidth="1.5" opacity="0" />)}
      <text className="cel-word" data-k="w0" opacity="0" fill="#fff" stroke={INK} strokeWidth="9">الضربة</text>
      <text className="cel-word" data-k="w1" opacity="0" fill="#ff5a4f" stroke={INK} strokeWidth="9">القاضية</text>
    </>
  )
}

export const scene: Scene = { Back, Front, animate }
