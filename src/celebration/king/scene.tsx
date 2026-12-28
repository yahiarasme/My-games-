import type { Scene } from '../types'
import '../celebration.css'
import { Coin, Crown, Foil, INK, KingBody, Throne } from './props'
import { animate, COINS } from './timeline'

function Back() {
  return (
    <>
      <Foil />
      <defs>
        <radialGradient id="k-halo"><stop stopColor="#ffd650" stopOpacity=".75" /><stop offset="1" stopColor="#ffd650" stopOpacity="0" /></radialGradient>
      </defs>
      <circle data-k="halo" r="100" fill="url(#k-halo)" opacity="0" />
      <g data-k="throne"><Throne /></g>
      {/* The royal cloth over the edge of the step */}
      <g data-k="cloth" stroke={INK} strokeWidth="2" strokeLinejoin="round">
        <path d="M-49 -4H49V9Q41 17 33 9Q25 17 16.5 9Q8 17 0 9Q-8 17 -16.5 9Q-25 17 -33 9Q-41 17 -49 9Z" fill="#a31a40" />
        <path d="M-49 9Q-41 17 -33 9Q-25 17 -16.5 9Q-8 17 0 9Q8 17 16.5 9Q25 17 33 9Q41 17 49 9" fill="none" stroke="url(#k-foil-v)" strokeWidth="3" />
      </g>
      <g data-k="body"><KingBody /></g>
    </>
  )
}

function Front() {
  return (
    <>
      <g data-k="gold"><Crown /></g>
      {[0, 1, 2].map((i) => <path key={i} data-k={'glint' + i} d="M0 -9L2 -2L9 0L2 2L0 9L-2 2L-9 0L-2 -2Z" fill="#fffbe0" stroke="#c98a10" strokeWidth="1" opacity="0" />)}
      {Array.from({ length: COINS }, (_, i) => <g key={i} data-k={'coin' + i} opacity="0"><Coin /></g>)}
      <text className="cel-word" data-k="w0" opacity="0" fill="url(#k-foil-v)" stroke={INK} strokeWidth="9">الملك</text>
      <text className="cel-word" data-k="w1" opacity="0" fill="url(#k-foil-v)" stroke={INK} strokeWidth="9">وصل</text>
    </>
  )
}

export const scene: Scene = { Back, Front, animate }
