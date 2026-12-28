/* The ring, the boxer and the belt, drawn once: the podium and the shop card share these. */
export const INK = '#111b33'
export const RED = '#e2332f'
export const BLUE = '#2b62d6'
export const SKIN = '#e2a76c'

const line = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const

/** A glove, knuckles down. The origin is the wrist. */
export function Glove() {
  return (
    <g {...line}>
      <path d="M-9 -4H9V8H-9Z" fill="#fff" />
      <path d="M-15 12Q-17 6 -8 5H8Q18 8 17 22Q16 36 0 36Q-15 36 -16 22Z" fill={RED} />
      <path d="M-15 14Q-24 16 -21 25Q-17 30 -10 24" fill={RED} />
      <path d="M-4 30Q6 31 11 22" fill="none" stroke="#ff8f86" strokeWidth="4" />
    </g>
  )
}

/** The boxer, from the soles up. The collar is 138 up; the arms are 44 and 42 long. */
export function Boxer() {
  const arm = (side: 'L' | 'R', x: number) => (
    <g transform={`translate(${x} -124)`}>
      <g data-k={'arm' + side} {...line}>
        <path d="M-9 -5Q0 -12 9 -5L8 44H-8Z" fill={SKIN} />
        <g transform="translate(0 44)">
          <g data-k={'fore' + side}>
            <path d="M-8 -4H8L7 30H-7Z" fill={SKIN} />
            <g transform="translate(0 26)"><Glove /></g>
          </g>
        </g>
      </g>
    </g>
  )
  return (
    <>
      {([['L', -16], ['R', 16]] as const).map(([side, x]) => (
        <g key={side} transform={`translate(${x} -58)`}>
          <g data-k={'leg' + side} {...line}>
            <path d="M-9 0H9L8 30H-8Z" fill={SKIN} />
            <path d="M-10 24H10L11 48Q22 50 20 58H-12Z" fill="#fff" />
            <path d="M-10 32H10M-10 40H10" stroke={RED} strokeWidth="3" />
          </g>
        </g>
      ))}
      <g {...line}>
        <path d="M-34 -128Q0 -146 34 -128L27 -74H-27Z" fill={SKIN} />
        <path d="M-20 -106Q-8 -98 0 -106Q8 -98 20 -106M0 -104V-82" fill="none" stroke="#b87a42" strokeWidth="3" />
        <path d="M-30 -82H30L37 -42Q18 -36 2 -42L0 -52L-2 -42Q-18 -36 -37 -42Z" fill={BLUE} />
        <path d="M-30 -84H30V-70H-30Z" fill="#ffd23f" />
        <path d="M-30 -66L-35 -44M30 -66L35 -44" stroke="#fff" strokeWidth="5" />
      </g>
      {arm('L', -33)}
      {arm('R', 33)}
    </>
  )
}

/** The gold plate in the middle of the belt. The origin is its middle; about 46 wide. */
export function Plate() {
  return (
    <g stroke={INK} strokeWidth="2.6" strokeLinejoin="round">
      <path d="M0 -20L8 -15L18 -16L20 -6L25 0L20 6L18 15L8 15L0 21L-8 15L-18 15L-20 6L-25 0L-20 -6L-18 -16L-8 -15Z" fill="url(#ko-gold)" />
      <circle r="11.5" fill={RED} />
      <path d="M0 -8L2.3 -2.8L8 -2.4L3.7 1.2L5 6.8L0 3.8L-5 6.8L-3.7 1.2L-8 -2.4L-2.3 -2.8Z" fill="#fff6c4" strokeWidth="1.4" />
    </g>
  )
}

export function Gold() {
  return (
    <defs>
      <linearGradient id="ko-gold" x2="1" y2="1">
        <stop stopColor="#fff6c4" /><stop offset=".35" stopColor="#ffcf3a" /><stop offset=".65" stopColor="#d18f12" /><stop offset="1" stopColor="#ffe483" />
      </linearGradient>
    </defs>
  )
}

/** A padded corner post. The origin is its foot; 62 tall. */
export function Post({ tint }: { tint: string }) {
  return (
    <g stroke={INK} strokeWidth="2.4" strokeLinejoin="round">
      <rect x="-3.5" y="-62" width="7" height="62" rx="2" fill="#c9d2e4" />
      <rect x="-6" y="-56" width="12" height="42" rx="4" fill={tint} />
      <circle cy="-63" r="4.5" fill="#ffd23f" />
    </g>
  )
}

/** A comic hit. The origin is its middle. */
export function Burst() {
  return (
    <g strokeLinejoin="round">
      <path d="M0 -34L8 -14L26 -24L18 -5L38 2L17 9L24 28L6 17L-4 36L-10 15L-30 22L-18 5L-38 -4L-16 -10L-22 -29L-6 -16Z" fill="#ffd23f" stroke={INK} strokeWidth="4" />
      <path d="M0 -17L4 -6L14 -10L9 0L18 3L8 6L10 15L1 9L-4 17L-6 7L-15 9L-8 1L-17 -3L-7 -5L-9 -14L-1 -7Z" fill="#fff" />
    </g>
  )
}
