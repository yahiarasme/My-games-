/* The player who was going easy on everyone, drawn once: the podium and the shop card share these. */
export const INK = '#14202e'
export const COAT = '#2f8f6b'
export const ROPE = '#d9a35a'
export const SKIN = '#e8b27a'
/** How many times the rope goes round. */
export const TURNS = 3

const line = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const

/** A length of rope along a path: an outline, the rope, and its twist. */
export function Rope({ d, k }: { d?: string; k?: string }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} data-k={k && k + 'A'} stroke={INK} strokeWidth="14" />
      <path d={d} data-k={k && k + 'B'} stroke={ROPE} strokeWidth="8" />
      <path d={d} data-k={k && k + 'C'} stroke="#8a5a22" strokeWidth="8" strokeDasharray="2.5 8" strokeLinecap="butt" />
    </g>
  )
}

/** Hangs down its own +y axis: 40 to the elbow, 42 more to the hand. */
function Arm({ side }: { side: 'L' | 'R' }) {
  return (
    <g data-k={'arm' + side} {...line}>
      <path d="M-10 -4Q0 -9 10 -4L9 22H-9Z" fill="#fff" />
      <path d="M-9 8H9" stroke="#d6404a" strokeWidth="6" />
      <path d="M-7 22H7L6 42H-6Z" fill={SKIN} />
      <g transform="translate(0 40)">
        <g data-k={'fore' + side}>
          <path d="M-6.5 -2H6.5L6 34H-6Z" fill={SKIN} />
          <circle cy="40" r="9" fill={SKIN} />
          <path d="M-5 45V50M0 47V52M5 45V50" strokeWidth="4" />
          {side === 'R' && (
            <g data-k="phone" transform="translate(0 46)">
              <rect x="-13" y="-22" width="26" height="42" rx="5" fill="#24324a" />
              <rect x="-9" y="-16" width="18" height="29" rx="2" fill="#7fe3ff" strokeWidth="2" />
              <path d="M-4 -4H4M0 -8V0" stroke="#fff" strokeWidth="3" />
            </g>
          )}
        </g>
      </g>
    </g>
  )
}

/** Legs, striped shirt, the tied arm, the rope over it, the coat over all of that, and the arm that did the work. */
export function Player() {
  return (
    <>
      {([['L', -15], ['R', 15]] as const).map(([side, x]) => (
        <g key={side} transform={`translate(${x} -62)`}>
          <g data-k={'leg' + side} {...line}>
            <path d="M-14 -6H14L12 50H-11Z" fill="#3f63a8" />
            <path d="M-12 40H12" stroke="#2c4983" strokeWidth="3" />
            <path d="M-13 48H12Q22 50 21 62H-14Q-17 54 -13 48Z" fill="#fff" />
            <path d="M-14 58H21" stroke="#d6404a" strokeWidth="4" />
          </g>
        </g>
      ))}
      <g {...line}>
        <path d="M-36 -136Q0 -154 36 -136L32 -60H-32Z" fill="#fff" />
        <path d="M-34 -118H34M-33 -100H33M-32 -82H32" stroke="#d6404a" strokeWidth="8" strokeLinecap="butt" />
        <path d="M-36 -136Q0 -154 36 -136L32 -60H-32Z" fill="none" />
      </g>
      <g transform="translate(-36 -130)"><Arm side="L" /></g>
      {[-119, -106, -93].map((y, i) => (
        <g key={y} data-k={'rope' + i}><Rope d={`M-47 ${y + 5}Q0 ${y - 8 + i * 3} 38 ${y - 4}`} /></g>
      ))}
      <g data-k="knot"><g transform="translate(14 -106)">
        <Rope d="M0 0Q-24 -18 -20 2Q-14 14 0 0Q22 -20 22 0Q18 14 0 0L10 26" />
        <circle r="7.5" fill={ROPE} {...line} />
      </g></g>
      <g data-k="coat" {...line}>
        <path d="M-40 -140Q0 -158 40 -140Q58 -96 60 -26Q0 -12 -60 -26Q-58 -96 -40 -140Z" fill={COAT} />
        <path d="M0 -146V-18" stroke="#1d654a" />
        <path d="M-34 -142L-6 -108L0 -144L6 -108L34 -142Q0 -158 -34 -142Z" fill="#fff3d6" />
        <path d="M-44 -60H-20M20 -60H44" stroke="#fff3d6" />
        {[-92, -68, -44].map((y) => <circle key={y} cx="9" cy={y} r="4" fill="#ffd23f" strokeWidth="3" />)}
      </g>
      <g transform="translate(36 -130)"><Arm side="R" /></g>
      <Rope k="lash" />
    </>
  )
}
