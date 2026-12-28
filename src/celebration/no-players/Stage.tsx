import { memo, type ReactNode } from 'react'
import { Cat, Chair, Cricket, Fan, Front, Glass, INK, PAPER, Table, TEAL, TERRA } from './props'

export const DUST = 26
export const GOLD_BITS = 30
export const WIND = 8

function Layer({ children }: { children: ReactNode }) {
  return <svg className="np-layer" viewBox="0 0 390 844" width="390" height="844">{children}</svg>
}

/** The back of the scene: wall, window and its sunlight, the bulb, the floor, the cat and the cricket. */
export const Cafe = memo(function Cafe() {
  return (
    <Layer>
      <defs>
        <linearGradient id="np-wall" x2="0" y2="1"><stop stopColor="#f7d79c" /><stop offset="1" stopColor="#eeb774" /></linearGradient>
        <linearGradient id="np-beam" x2="1" y2="1"><stop stopColor="#fff6c4" stopOpacity=".75" /><stop offset="1" stopColor="#ffe08a" stopOpacity=".08" /></linearGradient>
        <radialGradient id="np-glow"><stop stopColor="#fff2a0" stopOpacity=".95" /><stop offset=".45" stopColor="#ffd23f" stopOpacity=".4" /><stop offset="1" stopColor="#ffb02e" stopOpacity="0" /></radialGradient>
        <pattern id="np-tile" width="64" height="40" patternUnits="userSpaceOnUse">
          <rect width="64" height="40" fill="#f4e2bd" />
          <path d="M32 0L64 20L32 40L0 20Z" fill="#e3b078" stroke="#b9854c" strokeWidth="1.5" strokeOpacity=".6" />
          <path d="M32 9L50 20L32 31L14 20Z" fill="#f4e2bd" />
          <path d="M32 15L40 20L32 25L24 20Z" fill="#8cc7bb" />
        </pattern>
      </defs>
      <g data-k="cafe">
        <rect x="-700" y="-400" width="1800" height="980" fill="url(#np-wall)" />
        <path d="M-700 330H1100" stroke="#e1a45f" strokeWidth="3" />
        <rect x="-700" y="450" width="1800" height="130" fill={TEAL} />
        <path d="M-700 450H1100" stroke={INK} strokeWidth="4" />
        <path d="M-700 460H1100" stroke="#fff3d6" strokeWidth="5" />
        <rect x="-700" y="580" width="1800" height="800" fill="url(#np-tile)" />
        <path d="M-700 580H1100" stroke={INK} strokeWidth="5" />
        <path d="M-700 588H1100" stroke="#000" strokeOpacity=".15" strokeWidth="8" />
        {/* The window: the sun comes from here */}
        <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round">
          <path d="M24 330V196Q24 150 66 150Q108 150 108 196V330Z" fill="#9fdcf0" />
          <path d="M66 150V330M24 238H108" fill="none" strokeWidth="3.5" />
          <path d="M24 196Q66 168 108 196" fill="none" stroke="#fff" strokeWidth="2.5" strokeOpacity=".7" />
          <path d="M12 336H120" strokeWidth="7" />
          <path d="M24 330V196Q24 150 66 150Q108 150 108 196V330Z" fill="none" strokeWidth="9" stroke="#2f6e83" strokeOpacity=".0" />
        </g>
        {/* A sign nobody reads */}
        <g transform="translate(310 262) rotate(4)" stroke={INK} strokeWidth="4" strokeLinejoin="round">
          <path d="M-52 -22H52V24H-52Z" fill="#fff4d8" />
          <path d="M-46 -16H46V18H-46Z" fill="none" strokeWidth="2" stroke={TERRA} />
          <text y="-1" textAnchor="middle" className="np-sign">قهوة الشلّة</text>
          <text y="14" textAnchor="middle" className="np-sign-small">الشاي بـ ٥ جنيه</text>
          <path d="M-30 -24V-44M30 -24V-44" fill="none" />
        </g>
        <g data-k="bulb"><g transform="translate(0 500)">
          <path d="M0 -500V150" stroke={INK} strokeWidth="3.5" />
          <circle data-k="halo" cy="168" r="78" fill="url(#np-glow)" />
          <path d="M-9 148H9L8 160H-8Z" fill="#6c4a2b" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M-6 160Q-20 168 -16 184Q-12 200 0 200Q12 200 16 184Q20 168 6 160Z" fill="#fff3a0" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M-4 174Q0 186 4 174" fill="none" stroke="#e8a21e" strokeWidth="2" />
        </g></g>
        <path data-k="beam" d="M30 330L110 330L330 820L190 820Z" fill="url(#np-beam)" />
        {Array.from({ length: DUST }, (_, i) => <circle key={i} data-k={'dust' + i} r={1.2 + (i % 3) * 0.7} fill="#fffbe0" />)}
        <g data-k="cat" transform="translate(48 622)"><Cat /></g>
        <g data-k="cricket"><Cricket /></g>
      </g>
    </Layer>
  )
})

/** The furniture that arrives, each piece on its own. */
export const Furniture = memo(function Furniture() {
  return (
    <Layer>
      <g data-k="chair"><Chair /></g>
      <g data-k="table">
        <Table />
        {/* Paper napkins that the fan likes better than the tea */}
        {[0, 1].map((i) => (
          <g key={i} data-k={'flap' + i} transform={`translate(${i ? 22 : -34} -152)`}>
            <path d="M0 0L18 -3L20 8L2 11Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          </g>
        ))}
      </g>
      <g data-k="glass"><Glass k="tg" /></g>
      <g data-k="fan"><Fan /></g>
    </Layer>
  )
})

/** Steam and wind, over everybody. */
export const Air = memo(function Air() {
  return (
    <Layer>
      {[0, 1, 2].map((i) => <path key={i} data-k={'steam' + i} fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="5" strokeLinecap="round" />)}
      {Array.from({ length: WIND }, (_, i) => <path key={i} data-k={'wind' + i} d="M0 0H70" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0" />)}
    </Layer>
  )
})

/** What the show was meant to be: a searching light, a banner and gold. */
export const Buildup = memo(function Buildup() {
  return (
    <Layer>
      <defs>
        <linearGradient id="np-spot" x2="0" y2="1"><stop stopColor="#fffbe6" stopOpacity=".95" /><stop offset="1" stopColor="#fff2b0" stopOpacity=".12" /></linearGradient>
        <linearGradient id="np-ribbon" x2="0" y2="1"><stop stopColor="#ffe27a" /><stop offset=".5" stopColor="#ffb81c" /><stop offset="1" stopColor="#d98908" /></linearGradient>
      </defs>
      <g data-k="spot"><path d="M-14 0L-210 1100H210L14 0Z" fill="url(#np-spot)" /></g>
      <g data-k="banner" stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <path d="M-150 -42L150 -42L150 52L-150 52Z" fill="url(#np-ribbon)" />
        <path d="M-150 -42L-182 -42L-160 5L-182 52L-150 52Z" fill="#c47a06" />
        <path d="M150 -42L182 -42L160 5L182 52L150 52Z" fill="#c47a06" />
        <path d="M-136 -30H136M-136 40H136" fill="none" strokeWidth="2.5" stroke="#fff3a6" strokeDasharray="2 8" strokeLinecap="round" />
        <text y="22" textAnchor="middle" className="np-banner">بطل البطولة</text>
      </g>
      {Array.from({ length: GOLD_BITS }, (_, i) => (
        <path key={i} data-k={'gold' + i} d="M0 -8L5 0L0 8L-5 0Z" fill={i % 3 ? '#ffd23f' : '#fff3a6'} stroke="#c47a06" strokeWidth="1.5" />
      ))}
    </Layer>
  )
})

/** The paper that blows off and the picture of the winner's seat on the podium. */
export const Flyer = memo(function Flyer() {
  return (
    <Layer>
      <g data-k="flyer">
        <g data-k="flyerSheet">
          <path d="M-96 -140H96V140H-96Z" fill={PAPER} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          <path d="M-96 -140H96V140H-96Z" fill="none" stroke="#fff" strokeWidth="2" opacity=".5" transform="scale(.94)" />
          <g transform="translate(0 -88) scale(1.7)"><Front /></g>
          <path d="M-80 38H80M-80 56H80M-80 74H20M-80 92H80M-80 110H50" stroke={INK} strokeWidth="5" opacity=".6" strokeLinecap="round" />
          <path d="M30 70H84V118H30Z" fill="#d9c9a0" stroke={INK} strokeWidth="4" />
        </g>
      </g>
    </Layer>
  )
})
