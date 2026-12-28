import { rnd } from '@/entrance/motion'
import type { Scene } from '../types'
import '../celebration.css'
import { Bunting, Carrier, FLAGS, Hero, INK, Neighbour } from './props'
import { animate, PAPERS } from './timeline'

function Back() {
  return (
    <>
      <g data-k="flags0"><Bunting w={150} /></g>
      <g data-k="flags1"><Bunting w={150} /></g>
      {/* Cloth the winner swings overhead */}
      <path data-k="scarf" fill="#fff" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" opacity="0" />
      {[0, 1].map((i) => <g key={i} data-k={'fan' + i} opacity="0"><Neighbour i={i} k={'fan' + i} /></g>)}
      {[0, 1].map((i) => <path key={i} data-k={'clap' + i} d="M0 -7V-12M-6 -4L-10 -8M6 -4L10 -8" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" opacity="0" />)}
      <g data-k="man0"><Carrier side={-1} k="man0" /></g>
      <g data-k="man1"><Carrier side={1} k="man1" /></g>
      <g data-k="body"><Hero /></g>
    </>
  )
}

function Front() {
  return (
    <>
      {Array.from({ length: PAPERS }, (_, i) => (
        <rect key={i} data-k={'paper' + i} x="-3" y="-4" width={5 + rnd(i) * 3} height={7 + rnd(i + 30) * 3} rx="1" fill={FLAGS[i % FLAGS.length]} opacity="0" />
      ))}
      <text className="cel-word" data-k="w0" opacity="0" fill="#ffc233" stroke={INK} strokeWidth="9">ابن</text>
      <text className="cel-word" data-k="w1" opacity="0" fill="#ff6a5a" stroke={INK} strokeWidth="9">البلد</text>
    </>
  )
}

export const scene: Scene = { Back, Front, animate }
