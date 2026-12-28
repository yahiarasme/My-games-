import type { Scene } from '../types'
import '../celebration.css'
import { INK, Player } from './props'
import { animate } from './timeline'

const Back = () => <g data-k="body"><Player /></g>

function Front() {
  return (
    <>
      {/* What the other two think of it */}
      {[0, 1].map((i) => (
        <g key={i} data-k={'shock' + i} opacity="0" stroke={INK} strokeWidth="3" strokeLinejoin="round">
          <path d="M-5 -26H7L3 -6H-3Z" fill="#ff5a4f" />
          <circle cy="2" r="4.5" fill="#ff5a4f" />
        </g>
      ))}
      {[0, 1, 2].map((i) => <path key={i} data-k={'pop' + i} d="M0 -9L2 -2L9 0L2 2L0 9L-2 2L-9 0L-2 -2Z" fill="#fff" stroke={INK} strokeWidth="1.5" opacity="0" />)}
      <text className="cel-word" data-k="w0" opacity="0" fill="#8ff0c4" stroke={INK} strokeWidth="9">بإيد</text>
      <text className="cel-word" data-k="w1" opacity="0" fill="#ffe04a" stroke={INK} strokeWidth="9">واحدة</text>
    </>
  )
}

export const scene: Scene = { Back, Front, animate }
