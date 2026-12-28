/* Drawings of the premiere, shared by the scene, the shop card and the lobby badge. */
export const INK = '#101935'
export const WINE = '#96143a'
export const PLUM = '#4a0b2c'
export const ROSE = '#d02a4f'
export const GOLD = '#ffb81c'
export const SUN = '#ffe04a'
export const CREAM = '#fff1d6'
export const STEEL = '#c9d3ea'
export const LEATHER = '#28305a'

/** A five-point cinema star around its origin, 44 units across, with a cut-gem shade on one side of each point. */
export const STAR5 = 'M0 -22L6 -8L21 -7L9.5 3L13.5 18L0 10L-13.5 18L-9.5 3L-21 -7L-6 -8Z'
const FACETS = 'M0 -22V0L6 -8ZM21 -7L0 0L9.5 3ZM13.5 18L0 0L0 10ZM-13.5 18L0 0L-9.5 3ZM-21 -7L0 0L-6 -8Z'
export function GoldStar({ edge = 4 }: { edge?: number }) {
  return (
    <g stroke="none" strokeLinejoin="round">
      <path d={STAR5} fill={GOLD} stroke={INK} strokeWidth={edge * 2} />
      <path d={STAR5} fill={SUN} /><path d={FACETS} fill="#e58a08" opacity=".8" />
      <path d="M-15 -5L-5 -5.5L-1 -15" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".9" />
    </g>
  )
}

/** Press camera of the fifties, looking right. The origin is where it is held; the flash dish is at (-6, -62). */
export function PressCamera() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-6 -40V-52" strokeWidth="10" /><path d="M-6 -40V-52" stroke={STEEL} strokeWidth="4" />
      <path d="M-30 -36H20V28H-30Z" fill={LEATHER} />
      <path d="M-30 -36H20V-24H-30ZM-30 18H20V28H-30Z" fill={STEEL} />
      <path d="M-22 -14V8M-12 -14V8" stroke="#4d5a94" strokeWidth="4" />
      <path d="M20 -22L28 -18L32 -22L38 -16V14L32 20L28 14L20 18Z" fill="#8f1d3c" />
      <path d="M28 -17V13M33 -20V18" strokeWidth="3" />
      <path d="M38 -18H50Q56 -2 50 14H38Z" fill={GOLD} />
      <ellipse cx="52" cy="-2" rx="6" ry="15" fill="#7fc8ff" /><path d="M51 -10Q54 -8 54 -3" stroke="#fff" strokeWidth="3" fill="none" />
      <circle cx="-20" cy="-42" r="5" fill={ROSE} strokeWidth="3.5" />
    </g>
  )
}
/** The dish and its bulb: apart from the camera so that it can recoil. */
export function FlashDish() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
      <ellipse rx="17" ry="24" fill={STEEL} /><ellipse cx="3" rx="12" ry="19" fill="#fff" strokeWidth="3" />
      <path d="M-2 -13Q6 -8 6 0" stroke="#a7b6d8" strokeWidth="3" fill="none" />
      <circle cx="5" r="6" fill={SUN} strokeWidth="3" />
    </g>
  )
}
/** A flash is a drawn burst at the lamp, never a white screen. */
export function Pop() {
  return (
    <g strokeLinejoin="round">
      <circle r="44" fill="#fff6c9" opacity=".35" />
      <path d="M0 -46L8 -17L34 -32L19 -7L47 0L19 8L33 33L8 18L0 46L-8 18L-33 33L-19 8L-47 0L-19 -7L-34 -32L-8 -17Z" fill="#fff" stroke={GOLD} strokeWidth="4" />
    </g>
  )
}

/** Celebrity glasses: huge, gold and in no doubt. 92 units wide, centred between the eyes. */
const LENS = 'M-6 -19Q18 -26 40 -17Q47 -12 42 4Q36 21 20 22Q3 22 -2 4Z'
export function StarShades({ id }: { id: string }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <linearGradient id={id + 'g'} x2="0" y2="1"><stop stopColor="#33124a" /><stop offset=".6" stopColor="#a01c52" /><stop offset="1" stopColor="#ff8b4a" /></linearGradient>
        <clipPath id={id + 'c'}><path d={LENS} transform="translate(9 0)" /><path d={LENS} transform="translate(-9 0) scale(-1 1)" /></clipPath>
      </defs>
      <path d="M-50 -13L-60 -16M50 -13L60 -16" stroke={INK} strokeWidth="11" /><path d="M-50 -13L-59 -16M50 -13L59 -16" stroke={GOLD} strokeWidth="5" />
      <path d="M-7 -8Q0 -15 7 -8" fill="none" stroke={INK} strokeWidth="11" />
      {[1, -1].map((s) => (
        <g key={s} transform={`translate(${s * 9} 0) scale(${s} 1)`}>
          <path d={LENS} fill={`url(#${id}g)`} stroke={INK} strokeWidth="11" /><path d={LENS} fill={`url(#${id}g)`} stroke={GOLD} strokeWidth="5" />
        </g>
      ))}
      <path d="M-7 -8Q0 -15 7 -8" fill="none" stroke={GOLD} strokeWidth="5" />
      <g clipPath={`url(#${id}c)`} fill="#fff"><g data-k="glare"><path d="M-12 -40H4L-18 40H-34ZM12 -40H17L-5 40H-10Z" opacity=".85" /></g></g>
      <path d={STAR5} transform="translate(-47 -14) scale(.24)" fill="#fff" /><path d={STAR5} transform="translate(47 -14) scale(.24)" fill="#fff" />
    </g>
  )
}

export function BowTie() {
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-4 -5Q-20 -19 -33 -15Q-38 0 -33 15Q-20 19 -4 6Z" fill={GOLD} /><path d="M4 -5Q20 -19 33 -15Q38 0 33 15Q20 19 4 6Z" fill={GOLD} />
      <path d="M-8 -2Q-18 -5 -26 -4M-8 3Q-17 7 -25 7M8 -2Q18 -5 26 -4M8 3Q17 7 25 7" fill="none" stroke="#c46a06" strokeWidth="3" />
      <path d="M-28 -11Q-22 -12 -16 -8M14 -9Q21 -13 27 -11" stroke="#fff" strokeWidth="3" fill="none" />
      <rect x="-8" y="-9" width="16" height="18" rx="6" fill={SUN} />
    </g>
  )
}

/** Film with its sprocket holes, one frame long (46 units), and a tiny scene in each. */
export function FilmFrame({ i }: { i: number }) {
  return (
    <g>
      <rect x="-24" y="-27" width="48" height="54" fill="#1a1230" />
      <rect x="-19" y="-16" width="38" height="32" rx="3" fill={['#f3b04a', '#d9698a', '#5bb7b2'][i % 3]} />
      {i % 3 === 0 && <path d={STAR5} transform="scale(.55)" fill="#fff3d2" />}
      {i % 3 === 1 && <path d="M-9 14V4Q-9 -2 -3 -2H3Q9 -2 9 4V14ZM-6 -8a6 6 0 1 1 12 0a6 6 0 1 1 -12 0Z" fill="#4a0b2c" />}
      {i % 3 === 2 && <path d="M-14 14L-3 -5L3 4L7 -2L15 14Z" fill="#10476a" />}
      <path d="M-20 -21.500H22M-20 21.500H22" stroke="#fff1d6" strokeWidth="5" strokeDasharray="6 5.500" />
    </g>
  )
}
