import { rnd } from '@/entrance/motion'
import type { Scene } from '../types'
import '../celebration.css'
import { Footballer, GOLD, INK } from './props'
import { animate, BITS } from './timeline'

const TINTS = [GOLD, '#18b7ae', '#ff5d8f', '#fff', '#ff8a3c']

function Back() {
  return (
    <>
      <defs>
        <linearGradient id="su-beam" x2="0" y2="1"><stop stopColor="#ffe36b" stopOpacity="0" /><stop offset=".35" stopColor="#ffe36b" stopOpacity=".55" /><stop offset="1" stopColor="#ffd23f" stopOpacity=".12" /></linearGradient>
      </defs>
      {[0, 1].map((i) => <path key={i} data-k={'beam' + i} d="M-26 -190H26L9 0H-9Z" fill="url(#su-beam)" opacity="0" />)}
      {/* A slice of the pitch on the top of the step */}
      <g data-k="turf" stroke={INK} strokeWidth="2" strokeLinejoin="round">
        <path d="M-47 -5Q-40 -9 -33 -5Q-26 -10 -18 -5Q-9 -9 0 -5Q9 -10 18 -5Q26 -9 33 -5Q40 -10 47 -5V9H-47Z" fill="#2f9e4f" />
        <path d="M-46 8V-3M-18 8V-3H0V8M18 8V-3H34V8" fill="#57bf6b" stroke="none" opacity=".55" />
      </g>
      {[0, 1].map((i) => <ellipse key={i} data-k={'ring' + i} cy="-1" rx="40" ry="8" fill="none" stroke={i ? '#fff' : GOLD} strokeWidth="5" vectorEffect="non-scaling-stroke" opacity="0" />)}
      <g data-k="body"><Footballer number="10" /></g>
    </>
  )
}

function Front() {
  return (
    <>
      {Array.from({ length: BITS }, (_, i) => (
        <rect key={i} data-k={'bit' + i} x="-3" y="-5" width={5 + rnd(i) * 3} height={8 + rnd(i + 30) * 4} rx="1.5" fill={TINTS[i % TINTS.length]} opacity="0" />
      ))}
      <text className="cel-word" data-k="su" opacity="0" fill={GOLD} stroke={INK} strokeWidth="9">SU</text>
      {[0, 1, 2, 3].map((i) => <text key={i} className="cel-word" data-k={'i' + i} opacity="0" fill={GOLD} stroke={INK} strokeWidth="9">I</text>)}
    </>
  )
}

export const scene: Scene = { Back, Front, animate }
