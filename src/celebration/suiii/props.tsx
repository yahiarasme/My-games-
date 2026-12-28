/* The player and the ball, drawn once: the podium and the shop card share these. */

export const INK = '#0b1422'
export const TEAL = '#0f9690'
export const TEAL_DARK = '#08635f'
export const GOLD = '#ffc928'
export const SKIN = '#e8b27a'

/** A football, front on. The origin is the middle. */
export function Ball({ r = 40 }: { r?: number }) {
  const k = r / 40
  return (
    <g stroke={INK} strokeWidth={4 * k} strokeLinejoin="round" strokeLinecap="round">
      <circle r={r} fill="#fbfcff" />
      <path d="M0 -14L13 -4L8 11H-8L-13 -4Z" fill="#162033" transform={`scale(${k})`} />
      <path d="M0 -14V-33M13 -4L31 -10M8 11L19 27M-8 11L-19 27M-13 -4L-31 -10" fill="none" transform={`scale(${k})`} strokeWidth="3" />
      <path d="M-31 -10L-37 6L-30 20M31 -10L37 6L30 20M-12 -34L0 -40L12 -34L0 -26Z" fill="#162033" transform={`scale(${k})`} strokeWidth="2.5" />
      <path d={`M${-r * 0.6} ${-r * 0.55}Q${-r * 0.2} ${-r * 0.9} ${r * 0.3} ${-r * 0.8}`} fill="none" stroke="#fff" strokeWidth={5 * k} opacity=".9" />
      <circle r={r} fill="none" stroke={INK} strokeWidth={4 * k} />
    </g>
  )
}

/** A figure in the colours of nobody: teal shirt, gold sash, white shorts. The origin is the hips. */
export function Footballer({ number }: { number: string }) {
  const stroke = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
  const leg = (side: 'L' | 'R', x: number) => (
    <g transform={`translate(${x} 0)`}>
      <g data-k={'thigh' + side} {...stroke}>
        <path d="M-12 -4H12L13 22H-13Z" fill="#fbfcff" />
        <path d="M-10 22H10L9 38H-9Z" fill={SKIN} />
        <g transform="translate(0 38)">
          <g data-k={'shin' + side}>
            <path d="M-10 -2H10L11 30H-11Z" fill={GOLD} />
            <path d="M-10 -2H10L10 6H-10Z" fill={TEAL} />
            <path d="M-12 28H12Q22 30 22 42Q22 48 14 48H-10Q-16 46 -14 36Z" fill="#ff7a2a" />
            <path d="M-12 40H20" stroke="#fff" strokeWidth="3" opacity=".8" />
          </g>
        </g>
      </g>
    </g>
  )
  const arm = (side: 'L' | 'R', x: number) => (
    <g transform={`translate(${x} -54)`}>
      <g data-k={'arm' + side} {...stroke}>
        <path d="M-9 -4H9L8 22H-8Z" fill={TEAL} />
        <path d="M-8 16H8" stroke={GOLD} strokeWidth="4" />
        <path d="M-6 22H6L5 34H-5Z" fill={SKIN} />
        <g transform="translate(0 33)">
          <g data-k={'fore' + side}>
            <path d="M-6 -2H6L5 26H-5Z" fill={SKIN} />
            <path d="M-6 20H6" stroke="#fbfcff" strokeWidth="4" />
            <circle cy="30" r="7.5" fill={SKIN} />
          </g>
        </g>
      </g>
    </g>
  )
  return (
    <g>
      {leg('L', -13)}
      {leg('R', 13)}
      <g data-k="torso" {...stroke}>
        <path d="M-31 -60Q0 -74 31 -60L26 -2H-26Z" fill={TEAL} />
        <path d="M-31 -60L-8 -62L26 -2H2Z" fill={GOLD} opacity=".95" stroke="none" />
        <path d="M-31 -60Q0 -74 31 -60" fill="none" />
        <path d="M-12 -64Q0 -52 12 -64" fill="#fbfcff" strokeWidth="3.5" />
        <path d="M-27 -2H27L30 20H-30Z" fill="#fbfcff" />
        <path d="M-29 8H29" stroke={GOLD} strokeWidth="5" />
        <text x="0" y="-22" textAnchor="middle" className="cel-plain" style={{ fontSize: 25 }} fill={TEAL_DARK}>{number}</text>
        <path d="M-21 -44L-18 -38L-12 -38L-17 -34L-15 -28L-21 -32L-27 -28L-25 -34L-30 -38L-24 -38Z" fill="#fbfcff" strokeWidth="2" />
      </g>
      {arm('L', -33)}
      {arm('R', 33)}
    </g>
  )
}
