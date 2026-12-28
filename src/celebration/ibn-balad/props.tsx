/* The street and its people, drawn once: the podium and the shop card share these. */
export const INK = '#23160f'
export const SKIN = '#e2a76c'
export const FLAGS = ['#e5483d', '#ffc233', '#2fa39a', '#ff7fae', '#4b8fe0']

const line = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const

/** A face with a moustache, seen by a crowd that is singing. The origin is the chin. */
function Face({ cap, mouth, r = 21 }: { cap: string; mouth?: string; r?: number }) {
  return (
    <g {...line} strokeWidth="4">
      <circle cy={-r} r={r} fill={SKIN} />
      <path d={`M${-r} ${-r - 3}Q${-r} ${-2 * r - 9} 0 ${-2 * r - 9}Q${r} ${-2 * r - 9} ${r} ${-r - 3}Q0 ${-r - 13} ${-r} ${-r - 3}Z`} fill={cap} />
      <path d="M-10 -22V-19M10 -22V-19" strokeWidth="5" />
      <path d="M-12 -11Q-6 -17 0 -12Q6 -17 12 -11Q6 -8 0 -10Q-6 -8 -12 -11Z" fill={INK} strokeWidth="2" />
      <g data-k={mouth}><path d="M-6 -6Q0 3 6 -6Z" fill="#8c2430" strokeWidth="2.5" /></g>
    </g>
  )
}

/** One of the two who carry: galabeya, a shoulder under the winner, the near arm holding a leg. Origin between the feet. */
export function Carrier({ side, k }: { side: -1 | 1; k?: string }) {
  const cloth = side < 0 ? '#6f93c4' : '#c99a5b'
  const shade = side < 0 ? '#4d6fa0' : '#a27636'
  return (
    <g {...line}>
      <path d="M-17 -2H-3M4 -2H18" stroke="#5a3a20" strokeWidth="9" />
      <path d="M-27 -92Q0 -106 27 -92L33 -6Q0 2 -33 -6Z" fill={cloth} />
      <path d="M-14 -88L-18 -8M14 -88L18 -8" fill="none" stroke={shade} strokeWidth="3" />
      <path d="M-8 -98L0 -72L8 -98" fill="none" stroke="#fff3d6" strokeWidth="4" />
      <g transform={`translate(${side * 14} -94)`}><g data-k={k && k + 'Face'}><Face cap={side < 0 ? '#fff3d6' : '#8a4a2a'} mouth={k && k + 'Mouth'} /></g></g>
      <path d={`M${side * 24} -88Q${side * 40} -62 ${side * 8} -66`} fill="none" stroke={INK} strokeWidth="19" />
      <path d={`M${side * 24} -88Q${side * 40} -62 ${side * 8} -66`} fill="none" stroke={cloth} strokeWidth="11" />
      <circle cx={side * 4} cy="-66" r="7.5" fill={SKIN} />
    </g>
  )
}

/** The winner on their shoulders: white galabeya, a scarf, legs hanging in front. The collar is the origin; the seat is 72 down. */
export function Hero() {
  const arm = (side: 'L' | 'R', x: number) => (
    <g transform={`translate(${x} 12)`}>
      <g data-k={'arm' + side}>
        <path d="M-9 -4Q0 -9 9 -4L11 38H-11Z" fill="#fffaf0" />
        <g transform="translate(0 36)">
          <g data-k={'fore' + side}>
            <path d="M-11 -2H11L13 24H-13Z" fill="#fffaf0" />
            <path d="M-5 24H5V34H-5Z" fill={SKIN} />
            <circle cy="38" r="8.5" fill={SKIN} />
          </g>
        </g>
      </g>
    </g>
  )
  return (
    <g {...line}>
      {([['L', -13], ['R', 13]] as const).map(([side, x]) => (
        <g key={side} transform={`translate(${x} 68)`}>
          <g data-k={'leg' + side}>
            <path d="M-13 -6H13L11 40H-11Z" fill="#fffaf0" />
            <path d="M-6 40H6V52H-6Z" fill={SKIN} />
            <path d="M-10 50H9Q18 52 16 61H-10Z" fill="#8a4a2a" />
          </g>
        </g>
      ))}
      <path d="M-34 6Q0 -10 34 6L30 76Q0 86 -30 76Z" fill="#fffaf0" />
      <path d="M0 2V40" stroke="#c9b58c" strokeWidth="3" />
      {[14, 26, 38].map((y) => <circle key={y} cy={y} r="2.2" fill="#c9b58c" stroke="none" />)}
      <path d="M-26 2Q0 18 26 2L30 12Q0 30 -30 12Z" fill="#e5483d" />
      <path d="M-24 12L-28 52L-14 54L-12 18Z" fill="#e5483d" />
      <path d="M-27 46L-13 48" stroke="#ffd23f" strokeWidth="4" />
      {arm('L', -34)}
      {arm('R', 34)}
    </g>
  )
}

/** Someone from the street, clapping overhead. The origin is between the feet; about 86 tall. */
export function Neighbour({ i, k }: { i: number; k: string }) {
  const cloth = i ? '#8d6bc4' : '#e08a3c'
  return (
    <g {...line}>
      <path d="M-20 -52Q0 -62 20 -52L23 0H-23Z" fill={cloth} />
      {([['L', -1], ['R', 1]] as const).map(([side, s]) => (
        <g key={side} transform={`translate(${s * 18} -46)`}>
          <g data-k={k + side} transform={`rotate(${s * -166})`}>
            <path d="M0 0V48" stroke={INK} strokeWidth="15" />
            <path d="M0 0V48" stroke={cloth} strokeWidth="7" />
            <circle cy="55" r="8.5" fill={SKIN} />
          </g>
        </g>
      ))}
      <g transform="translate(0 -50)"><g data-k={k + 'Face'}><Face cap={i ? '#2b1a12' : '#2fa39a'} mouth={k + 'Mouth'} r={18} /></g></g>
    </g>
  )
}

/** Paper flags on a string between two balconies. `w` wide, sagging in the middle. */
export function Bunting({ w }: { w: number }) {
  const at = (u: number) => [u * w, 26 * 4 * u * (1 - u)] as const
  return (
    <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
      <path d={`M0 0Q${w / 2} 52 ${w} 0`} fill="none" strokeWidth="2.5" />
      {Array.from({ length: 8 }, (_, i) => {
        const [x, y] = at((i + 0.7) / 8.4)
        return <path key={i} d={`M${x - 6} ${y}H${x + 6}L${x} ${y + 14}Z`} fill={FLAGS[i % FLAGS.length]} />
      })}
    </g>
  )
}
