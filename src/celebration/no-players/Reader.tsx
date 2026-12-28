import { memo } from 'react'
import { Arm, Front, Glass, INK, SKIN } from './props'

const TROUSERS = '#5d6f94'
const SLIPPER = '#2f6fd1'

/** One leg from the hip: a short thigh, then a shin that hangs from the knee. The origin is the hip. */
function Leg({ side }: { side: -1 | 1 }) {
  const name = side < 0 ? 'L' : 'R'
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <g data-k={'thigh' + name}>
        <path d="M-13 -6Q0 -12 13 -6L14 28H-14Z" fill={TROUSERS} />
        <g transform="translate(0 28)">
          <g data-k={'shin' + name}>
            <path d="M-12 -2H12L10 58H-10Z" fill={TROUSERS} />
            <path d="M-12 40H12" stroke="#43517a" strokeWidth="3" />
            <path d="M-12 56Q-16 70 -4 72H14Q22 72 20 62L10 56Z" fill={SLIPPER} />
            <path d="M-10 58H10" stroke="#fff" strokeWidth="3" opacity=".7" />
          </g>
        </g>
      </g>
    </g>
  )
}

/** The body under the head: legs, shirt and arms. The collar is the origin; the seat is 80 units down. */
export const Body = memo(function Body() {
  return (
    <svg viewBox="-60 -108 120 120" className="actor-over np-body">
      <g transform="translate(-20 80)"><Leg side={-1} /></g>
      <g transform="translate(20 80)"><Leg side={1} /></g>
      <g data-k="torso" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
        <path d="M-42 12Q-26 -3 0 -3Q26 -3 42 12L38 80Q0 92 -38 80Z" fill="#8fd1b8" />
        <path d="M-30 6Q-16 20 0 20Q16 20 30 6" fill="none" stroke="#fff" strokeWidth="5" opacity=".9" />
        <path d="M-12 -2L0 26L12 -2Q0 -8 -12 -2Z" fill="#fff" strokeWidth="3.5" />
        <path d="M-38 34H38M-37 52H37M-36 70H36" fill="none" stroke="#5fb092" strokeWidth="3" opacity=".8" />
        <path d="M0 26V76" stroke="#5fb092" strokeWidth="3" strokeDasharray="1 9" />
        <path d="M22 44L36 40L34 56L24 56Z" fill="#fff" strokeWidth="3" />
      </g>
      <g transform="translate(-40 12)"><g data-k="armL"><Arm side={-1} reachKey="foreL" /></g></g>
      <g transform="translate(40 12)"><g data-k="armR"><Arm side={1} reachKey="foreR" /></g></g>
    </svg>
  )
})

/** What is held in front of the face: the paper, and the tea on its way to the mouth. */
export const Over = memo(function Over() {
  return (
    <svg viewBox="-60 -108 120 120" className="actor-over np-over">
      <g data-k="news">
        <g data-k="newsTilt">
          <path data-k="newsSheet" fill="#efe6cf" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <g data-k="newsPrint"><Front /></g>
        </g>
      </g>
      <g data-k="hglass">
        <g transform="translate(0 24)"><Glass k="hg" /></g>
        <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M-10 -4Q-14 6 -6 10Q4 12 10 6L9 -4Z" fill={SKIN} />
          <path d="M-5 -4V3M0 -4V4M5 -4V3" strokeWidth="2.5" fill="none" />
        </g>
      </g>
      <g data-k="shades" opacity="0" />
    </svg>
  )
})

export { SKIN }
