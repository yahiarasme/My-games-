import { Arm, INK } from './props'

const TROUSERS = '#5d6f94'
const SLIPPER = '#2f6fd1'

/** One leg from the hip: a short thigh, then a shin that hangs from the knee. The origin is the hip. */
function Leg({ side }: { side: 'L' | 'R' }) {
  return (
    <g data-k={'thigh' + side}>
      <path d="M-13 -6Q0 -12 13 -6L14 28H-14Z" fill={TROUSERS} />
      <g transform="translate(0 28)">
        <g data-k={'shin' + side}>
          <path d="M-12 -2H12L10 58H-10Z" fill={TROUSERS} />
          <path d="M-12 40H12" stroke="#43517a" strokeWidth="3" />
          <path d="M-12 56Q-16 70 -4 72H14Q22 72 20 62L10 56Z" fill={SLIPPER} />
          <path d="M-10 58H10" stroke="#fff" strokeWidth="3" opacity=".7" />
        </g>
      </g>
    </g>
  )
}

/** The body under the head: legs, shirt and arms. The collar is the origin; the seat is 80 units down. */
export function Body() {
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <g transform="translate(-20 80)"><Leg side="L" /></g>
      <g transform="translate(20 80)"><Leg side="R" /></g>
      <path d="M-42 12Q-26 -3 0 -3Q26 -3 42 12L38 80Q0 92 -38 80Z" fill="#8fd1b8" />
      <path d="M-12 -2L0 26L12 -2Q0 -8 -12 -2Z" fill="#fff" strokeWidth="3.5" />
      <path d="M-38 34H38M-37 52H37M-36 70H36" fill="none" stroke="#5fb092" strokeWidth="3" opacity=".8" />
      <path d="M22 44L36 40L34 56L24 56Z" fill="#fff" strokeWidth="3" />
      <g transform="translate(-40 12)"><g data-k="armL"><Arm side={-1} reachKey="foreL" /></g></g>
      <g transform="translate(40 12)"><g data-k="armR"><Arm side={1} reachKey="foreR" /></g></g>
    </g>
  )
}
