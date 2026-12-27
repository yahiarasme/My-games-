/* Drawings shared by the scene, the shop card and the lobby badge. Every one stands on its own origin. */
export const INK = '#101935'
export const RED = '#e4312b'
export const GOLD = '#ffb81c'
export const SUN = '#ffe04a'
export const TEAL = '#12b8a6'
export const CREAM = '#fff1d6'

/** Egyptian goblet drum. The origin is the middle of the drum, the skin is at -88 and the foot at +92. */
export function Tabla({ id }: { id: string }) {
  return (
    <>
      <defs>
        <clipPath id={id + '-bowl'}>
          <path d="M-61 -86C-61 -36 -29 -22 -25 14C-23 42 -38 62 -45 86Q0 104 45 86C38 62 23 42 25 14C29 -22 61 -36 61 -86Z" />
        </clipPath>
        <pattern id={id + '-pearl'} width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="translate(0 -4)">
          <rect width="26" height="26" fill="#0f8f97" />
          <path d="M13 0L26 13L13 26L0 13Z" fill={CREAM} />
          <path d="M13 5L21 13L13 21L5 13Z" fill={RED} />
          <path d="M13 9L17 13L13 17L9 13Z" fill={SUN} />
          <circle r="2.6" fill={SUN} /><circle cx="26" r="2.6" fill={SUN} /><circle cy="26" r="2.6" fill={SUN} /><circle cx="26" cy="26" r="2.6" fill={SUN} />
        </pattern>
      </defs>
      <g clipPath={`url(#${id}-bowl)`}>
        <rect x="-70" y="-90" width="140" height="200" fill={`url(#${id}-pearl)`} />
        <path d="M-70 -60H70V-40H-70Z" fill="#0b5d78" />
        <path d="M-66 -50H66" stroke={SUN} strokeWidth="5" strokeDasharray="1 11" strokeLinecap="round" />
        <path d="M-40 6H40V24H-40Z" fill={GOLD} />
        <path d="M-60 70H60V110H-60Z" fill={GOLD} />
        <path d="M-60 76Q0 92 60 76" fill="none" stroke="#c8730c" strokeWidth="4" />
        {/* Light from the left, shade on the right. */}
        <path d="M22 -90H80V110H34C28 60 4 40 10 6C14 -20 36 -30 22 -90Z" fill={INK} opacity=".24" />
        <path d="M-50 -78C-48 -44 -22 -26 -17 6" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".6" />
      </g>
      <path d="M-61 -86C-61 -36 -29 -22 -25 14C-23 42 -38 62 -45 86Q0 104 45 86C38 62 23 42 25 14C29 -22 61 -36 61 -86Z"
        fill="none" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
    </>
  )
}

/** The skin and its metal ring, apart from the body so that it can take the blow. */
export function TablaHead() {
  return (
    <>
      <path d="M-66 -91V-79Q0 -46 66 -79V-91Z" fill={GOLD} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M-46 -68V-60M-20 -61V-52M20 -61V-52M46 -68V-60" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <ellipse cy="-91" rx="66" ry="22" fill="#ffd66b" stroke={INK} strokeWidth="6" />
    </>
  )
}
export function TablaSkin() {
  return (
    <>
      <ellipse rx="55" ry="15.5" fill="#fff8e6" stroke={INK} strokeWidth="3" />
      <path d="M-42 -4Q-10 -14 30 -9" stroke="#e9cfa0" strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse rx="21" ry="5.5" fill="#d9a35b" opacity=".75" />
    </>
  )
}

/** A left hand, palm down. The wrist is the origin and the fingers point down and right. */
export function Hand({ sleeve, skin = '#c98650' }: { sleeve: string; skin?: string }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={INK}>
      <path d="M-62 -64L-34 -84L6 -22L-22 0Z" fill={sleeve} strokeWidth="5" />
      <path d="M-24 -4L8 -26" stroke={SUN} strokeWidth="7" />
      <path d="M-22 1L7 -22Q26 -20 36 -7L55 8Q61 16 52 19L36 11L48 24Q50 33 40 31L24 18L31 31Q30 39 21 35L8 21Q-3 29 -12 20Q-20 12 -22 1Z"
        fill={skin} strokeWidth="5" />
      <path d="M12 -3Q20 0 24 7" fill="none" strokeWidth="3.5" />
    </g>
  )
}

/** Folk oboe, laid along x: reed at the left, bell at the right, holes on top. */
export function Mizmar() {
  return (
    <g stroke={INK} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-118 -5L-94 -7V7L-118 5Q-124 0 -118 -5Z" fill={CREAM} />
      <ellipse cx="-91" rx="7" ry="19" fill={SUN} />
      <path d="M-86 -11L58 -19C82 -21 96 -34 108 -47V47C96 34 82 21 58 19L-86 11Z" fill="#b5521e" />
      <path d="M-80 -7L58 -14" stroke="#f39a4a" strokeWidth="5" />
      <path d="M-68 12V-12M-60 12V-13" stroke={SUN} strokeWidth="6" />
      <path d="M50 -19L70 -22V22L50 19Z" fill={TEAL} />
      <path d="M56 -12L64 0L56 12" fill="none" stroke={SUN} strokeWidth="4" />
      <ellipse cx="108" rx="15" ry="48" fill={GOLD} />
      <ellipse cx="110" rx="7.5" ry="33" fill="#5b1f22" strokeWidth="4" />
      {[-42, -24, -6, 12, 30].map((x) => <ellipse key={x} cx={x} cy="-3" rx="5" ry="6" fill={INK} stroke="none" />)}
    </g>
  )
}

/** Egyptian red tarboosh. It sits on its origin, 46 units wide at the brim. */
export function Tarboosh() {
  return (
    <g strokeLinejoin="round" stroke={INK}>
      <path d="M-23 4L-17 -30Q0 -37 17 -30L23 4Q0 13 -23 4Z" fill="#dd2630" strokeWidth="4" />
      <path d="M7 -33L17 -30L23 4Q17 8 10 8.5Q13 -14 7 -33Z" fill="#8f1029" stroke="none" opacity=".7" />
      <path d="M-13 -24L-17 -2" stroke="#ff8f86" strokeWidth="4" strokeLinecap="round" />
      <ellipse cy="-31" rx="17" ry="4.5" fill="#f2474a" strokeWidth="3.5" />
      <path d="M-22 0Q0 9 22 0" fill="none" stroke={SUN} strokeWidth="3" />
    </g>
  )
}
export function Tassel() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M0 0Q9 1 11 13" fill="none" stroke={INK} strokeWidth="4" />
      <path d="M7 12H15L18 32Q11 36 5 32Z" fill={INK} stroke={INK} strokeWidth="2" />
      <path d="M7 14H15" stroke={SUN} strokeWidth="4" />
      <path d="M10 20L9 30M13.5 20V30" stroke="#51618f" strokeWidth="1.5" />
    </g>
  )
}

export const STAR = 'M0 -20C3 -10 5 -7 8 -6C12 -5 17 -7 20 -5C17 0 11 2 10 6C9 11 14 15 12 18C7 17 4 12 0 12C-4 12 -8 18 -13 17C-13 12 -9 9 -10 4C-11 0 -17 -1 -20 -6C-15 -8 -10 -5 -7 -7C-4 -9 -3 -15 0 -20Z'
