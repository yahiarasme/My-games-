/* The café and everyone in it, drawn once: the scene, the shop card and the sticker-sized thumbnail share these. */
export const INK = '#2b1710'
export const CREAM = '#fff0d2'
export const WALL = '#f2c487'
export const TEAL = '#2f9a8c'
export const TERRA = '#d9703a'
export const PLASTIC = '#fbf8ef'
export const PLASTIC_SHADE = '#d6d0bf'
export const WOOD = '#b0692f'
export const TEA = '#c8650f'
export const GOLD = '#ffc233'
export const PAPER = '#efe6cf'
export const SKIN = '#e8b27a'

/** A white monobloc chair, front on. The origin is the floor between its feet; the seat is 94 units up. */
export function Chair() {
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="3" rx="62" ry="9" fill="#000" opacity=".18" stroke="none" />
      <path d="M-30 -92L-37 0M30 -92L37 0" fill="none" strokeWidth="9" stroke={INK} />
      <path d="M-30 -92L-37 0M30 -92L37 0" fill="none" strokeWidth="4" stroke={PLASTIC_SHADE} />
      <path d="M-22 -96L-26 -12M22 -96L26 -12" fill="none" strokeWidth="7" stroke={INK} opacity=".55" />
      <g data-k="chairBody"><g transform="translate(0 94)">
        <path d="M-37 -250Q-40 -272 0 -272Q40 -272 37 -250L33 -128Q0 -118 -33 -128Z" fill={PLASTIC} />
        <path d="M-26 -246Q0 -254 26 -246M-26 -218Q0 -226 26 -218M-26 -190Q0 -198 26 -190M-26 -162Q0 -170 26 -162" fill="none" stroke={PLASTIC_SHADE} strokeWidth="6" />
        <path d="M-37 -250Q-40 -272 0 -272Q40 -272 37 -250" fill="none" stroke="#fff" strokeWidth="3" opacity=".9" />
        <path d="M-44 -100Q-46 -112 -34 -114L34 -114Q46 -112 44 -100L40 -84Q0 -78 -40 -84Z" fill={PLASTIC} />
        <path d="M-40 -84Q0 -78 40 -84L38 -90Q0 -84 -38 -90Z" fill={PLASTIC_SHADE} stroke="none" />
      </g></g>
    </g>
  )
}

/** A small round wooden café table. The origin is the floor under its middle; the top is 150 units up. */
export function Table() {
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="4" rx="60" ry="9" fill="#000" opacity=".18" stroke="none" />
      <path d="M-30 -140L-44 0M30 -140L44 0M0 -138L0 -10" fill="none" strokeWidth="12" stroke={INK} />
      <path d="M-30 -140L-44 0M30 -140L44 0M0 -138L0 -10" fill="none" strokeWidth="6" stroke={WOOD} />
      <path d="M-40 -66H40" strokeWidth="7" />
      <ellipse cx="0" cy="-146" rx="62" ry="16" fill="#8a4a1d" />
      <ellipse cx="0" cy="-152" rx="62" ry="16" fill={WOOD} />
      <path d="M-44 -156Q-10 -166 30 -160M-30 -148Q0 -144 38 -150" fill="none" stroke="#d58a47" strokeWidth="3" opacity=".8" />
    </g>
  )
}

/** A tea glass with its spoon, the origin on the table under its foot. Sixty units of tea at most. */
export function Glass({ k }: { k: string }) {
  return (
    <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cy="2" rx="26" ry="6" fill="#fff" />
      <ellipse cy="1" rx="26" ry="6" fill="none" stroke="#d63a2f" strokeWidth="2.5" />
      <clipPath id={'np-glass-' + k}><path d="M-13 -2L-16 -52Q0 -47 16 -52L13 -2Q0 3 -13 -2Z" /></clipPath>
      <path d="M-13 -2L-16 -52Q0 -47 16 -52L13 -2Q0 3 -13 -2Z" fill="#ffecc4" fillOpacity=".55" />
      <g clipPath={`url(#np-glass-${k})`}>
        <g data-k={k + 'Tea'}><g transform="translate(0 44)">
          <rect x="-24" y="-44" width="48" height="60" fill={TEA} stroke="none" />
          <ellipse cy="-44" rx="17" ry="3.2" fill="#f0902d" stroke="none" />
        </g></g>
        <path d="M-10 -6L-12 -44" stroke="#fff" strokeWidth="3" opacity=".6" />
      </g>
      <path d="M-13 -2L-16 -52Q0 -47 16 -52L13 -2Q0 3 -13 -2Z" fill="none" />
      <path d="M-17 -52Q0 -47 17 -52" fill="none" stroke="#fff" strokeWidth="3" />
      <path d="M2 -14L13 -64" strokeWidth="2.5" stroke={INK} />
      <ellipse cx="14" cy="-67" rx="4" ry="6" fill="#d8dce6" transform="rotate(14 14 -67)" />
    </g>
  )
}

/** The old fan: a green pedestal with a cage that turns its face from side to side. Origin at the floor under the stem. */
export function Fan() {
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="4" rx="40" ry="8" fill="#000" opacity=".18" stroke="none" />
      <path d="M-26 -2Q-26 -16 -14 -18H14Q26 -16 26 -2Z" fill="#256b61" />
      <path d="M0 -18V-128" strokeWidth="11" stroke={INK} />
      <path d="M0 -18V-128" strokeWidth="5" stroke="#3aa797" />
      <path d="M-9 -66H9" strokeWidth="6" />
      <g transform="translate(0 -138)">
        <g data-k="fanHead">
          <path d="M-16 -2H30Q36 -2 36 6V16Q36 24 30 24H-16Q-24 24 -24 16V6Q-24 -2 -16 -2Z" fill="#256b61" />
          <circle cx="0" cy="-16" r="0" />
          <circle cx="0" cy="-26" r="40" fill="#bfeee6" fillOpacity=".25" />
          <g data-k="blades" transform="translate(0 -26)">
            {[0, 90, 180, 270].map((a) => (
              <path key={a} transform={`rotate(${a})`} d="M0 0Q-10 -14 -4 -31Q10 -33 12 -16Q8 -4 0 0Z" fill="#7ad4c4" strokeWidth="3.5" />
            ))}
            <circle r="7" fill="#ffd25c" strokeWidth="3.5" />
          </g>
          <circle data-k="blur" cx="0" cy="-26" r="32" fill="#fff" opacity="0" stroke="none" />
          <circle cx="0" cy="-26" r="40" fill="none" strokeWidth="4.5" />
          <circle cx="0" cy="-26" r="27" fill="none" strokeWidth="2.5" opacity=".7" />
          <circle cx="0" cy="-26" r="14" fill="none" strokeWidth="2.5" opacity=".7" />
          <path d="M-40 -26H40M0 -66V14M-28 -54L28 2M28 -54L-28 2" fill="none" strokeWidth="2" opacity=".6" />
        </g>
      </g>
    </g>
  )
}

/** The street cat, sitting and unimpressed. The origin is under it. */
export function Cat() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cy="2" rx="30" ry="6" fill="#000" opacity=".18" stroke="none" />
      <g data-k="tail"><path d="M20 -6Q52 -4 46 -34Q44 -44 52 -48" fill="none" strokeWidth="12" stroke={INK} /><path d="M20 -6Q52 -4 46 -34Q44 -44 52 -48" fill="none" strokeWidth="6" stroke="#e58f3c" /></g>
      <path d="M-22 0Q-30 -32 -14 -50Q0 -60 14 -50Q30 -32 22 0Z" fill="#e58f3c" />
      <path d="M-12 -2V-24M12 -2V-24" stroke="#c46f20" strokeWidth="3" />
      <path d="M-16 0H-4M4 0H16" strokeWidth="6" />
      <g data-k="catHead" transform="translate(0 -58)">
        <path d="M-22 -8L-24 -30L-9 -20Q0 -23 9 -20L24 -30L22 -8Q26 14 0 16Q-26 14 -22 -8Z" fill="#e58f3c" />
        <path d="M-17 -24L-19 -14L-12 -19ZM17 -24L19 -14L12 -19Z" fill="#f6b5a0" stroke="none" />
        <path d="M-8 -14V-8M0 -16V-9M8 -14V-8" stroke="#c46f20" strokeWidth="3" />
        <g data-k="catEyes" fill="none" strokeWidth="3"><path d="M-14 -2Q-9 1 -4 -2M4 -2Q9 1 14 -2" /></g>
        <path d="M-3 4L3 4L0 7Z" fill="#c4574b" strokeWidth="2.5" />
        <g data-k="catJaw" transform="translate(0 12)"><ellipse rx="6" ry="1" fill="#7a1f27" stroke={INK} strokeWidth="2.5" /></g>
        <path d="M-20 3H-34M-20 8L-33 11M20 3H34M20 8L33 11" fill="none" strokeWidth="1.8" opacity=".7" />
      </g>
    </g>
  )
}

/** One cricket, side on, ready to jump. */
export function Cricket() {
  return (
    <g stroke={INK} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-7 -2Q-1 -9 7 -3Q9 1 3 3H-7Z" fill="#2f6b2f" />
      <path d="M-7 -2L-12 -9M7 -3L14 -10M2 2L-2 8M-2 2L-7 8" fill="none" />
      <path d="M-7 -2L-4 -8" />
    </g>
  )
}

/** The newspaper: the front page as the reader holds it up. The origin is the middle of its top edge. */
export function Front() {
  return (
    <g stroke={INK} strokeLinejoin="round" strokeLinecap="round">
      <text x="0" y="22" textAnchor="middle" className="np-paper-title">جورنال الحتّة</text>
      <path d="M-46 28H46" strokeWidth="2.5" />
      <rect x="-46" y="34" width="92" height="26" fill="#d94a3a" stroke={INK} strokeWidth="2.5" />
      <text x="0" y="55" textAnchor="middle" className="np-paper-head">فوز متوقع</text>
      <path d="M-46 68H4M-46 76H4M-46 84H-10M10 66H46V90H10Z" strokeWidth="2.5" fill="none" />
      <path d="M12 82L22 74L30 82L38 72L44 80" strokeWidth="2" fill="none" />
    </g>
  )
}

/** Hands and sleeves are the same for every reader. The arm hangs down its own +y axis. */
export function Arm({ side, reachKey }: { side: -1 | 1; reachKey: string }) {
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-9 -3Q0 -9 9 -3L8 40Q0 45 -8 40Z" fill="#3aa0c8" />
      <path d="M-8 30H8" stroke="#2478a0" strokeWidth="3" />
      <g transform="translate(0 40)">
        <g data-k={reachKey}>
          <path d="M-7 -2Q0 -6 7 -2L6 40H-6Z" fill={SKIN} />
          <g transform="translate(0 44)">
            <path d="M-8 -2Q-11 10 -3 13Q6 15 9 5L7 -3Z" fill={SKIN} />
            <path d={side > 0 ? 'M-6 6L-9 14' : 'M6 6L9 14'} strokeWidth="2.5" fill="none" />
          </g>
        </g>
      </g>
    </g>
  )
}
