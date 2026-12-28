import { memo, type ReactNode } from 'react'
import { CREAM, FilmFrame, FlashDish, GOLD, GoldStar, INK, PLUM, Pop, PressCamera, ROSE, STAR5, STEEL, SUN, WINE } from './props'

export const FOLDS = 7
export const BULBS = 40
export const FANS = 14
export const FILM = 15
export const GLITTER = 72
export const PRESS = 4

function Layer({ children }: { children: ReactNode }) {
  return <svg className="star-layer" viewBox="0 0 390 844" width="390" height="844">{children}</svg>
}

/** The picture palace at the end of the carpet. The doorway stands on the origin. */
function Palace() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
      <path d="M-178 0V-96H-134V-132H-96V-168H-58V-196H58V-168H96V-132H134V-96H178V0Z" fill="#7c2465" />
      <path d="M134 -96H178V0H134ZM96 -132H112V0H96Z" fill="#4e1550" stroke="none" />
      <path d="M-178 -96H-134M-134 -132H-96M-96 -168H-58M-58 -196H58M58 -168H96M96 -132H134M134 -96H178" stroke={GOLD} strokeWidth="6" />
      <path d="M-44 -190V-92M-30 -190V-92M30 -190V-92M44 -190V-92" stroke={GOLD} strokeWidth="4" />
      <path d="M0 -204L9 -238L0 -262L-9 -238Z" fill={SUN} />
      {[-156, -116, 116, 156].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i % 3 ? -88 : -68})`}>
          <rect x="-13" width="26" height="40" rx="2" fill={['#ff9d5c', '#5bb7b2', '#ffd35c', '#e86a92'][i]} strokeWidth="3" />
          <circle cy="14" r="6.5" fill={CREAM} strokeWidth="2.5" /><path d="M-8 36Q0 20 8 36Z" fill={INK} stroke="none" />
        </g>
      ))}
      <rect x="-82" y="-112" width="164" height="34" rx="6" fill={ROSE} />
      <g data-k="lights"><rect x="-76" y="-106" width="152" height="22" rx="4" fill="none" stroke={SUN} strokeWidth="3.5" strokeDasharray=".1 7.6" strokeLinecap="round" /></g>
      <text y="-89" textAnchor="middle" className="star-palace">سينما قشطة</text>
      <path d="M-92 -78H92L82 -66H-82Z" fill={GOLD} />
      <path d="M-74 -66H74V0H-74Z" fill="#33103f" />
      <path d="M-34 0V-42Q-34 -62 0 -62Q34 -62 34 -42V0Z" fill="#fff3b0" strokeWidth="5" />
      <path d="M-68 0V-52H-46V0M46 0V-52H68V0" fill="#ffb24a" strokeWidth="3" />
    </g>
  )
}

function Palm({ x, s }: { x: number; s: number }) {
  return (
    <g transform={`translate(${x} 402) scale(${s} ${Math.abs(s)})`}>
      <path d="M-4 0Q3 -60 -3 -112H6Q12 -56 7 0Z" fill="#2c0f45" />
      <path d="M2 -110Q-26 -138 -50 -112Q-24 -124 0 -106Q-34 -112 -40 -84Q-22 -106 4 -104Q34 -118 46 -88Q40 -114 6 -108Q34 -134 56 -112Q34 -142 4 -112Q4 -142 -18 -146Q0 -136 2 -110Z" fill="#2c0f45" />
    </g>
  )
}

export const Premiere = memo(function Premiere() {
  return (
    <Layer>
      <defs>
        <clipPath id="ss-hole"><rect x="-14" y="-300" width="418" height="1500" /></clipPath>
        <linearGradient id="ss-sky" x2="0" y2="1"><stop stopColor="#160a3c" /><stop offset=".6" stopColor="#5e1660" /><stop offset="1" stopColor="#f0633f" /></linearGradient>
        <linearGradient id="ss-floor" x2="0" y2="1"><stop stopColor="#b0405c" /><stop offset=".25" stopColor="#5d1b51" /><stop offset="1" stopColor="#250c3c" /></linearGradient>
        <linearGradient id="ss-rug" x2="0" y2="1"><stop stopColor="#ff5a5a" /><stop offset=".4" stopColor="#d81f3f" /><stop offset="1" stopColor="#9c0f38" /></linearGradient>
        <linearGradient id="ss-beam" x2="0" y2="1"><stop stopColor="#fffbe0" stopOpacity=".85" /><stop offset="1" stopColor="#ffe98a" stopOpacity=".08" /></linearGradient>
        <radialGradient id="ss-glow"><stop stopColor="#fff5b8" stopOpacity=".95" /><stop offset=".4" stopColor="#ffc53a" stopOpacity=".55" /><stop offset="1" stopColor="#ff8a3a" stopOpacity="0" /></radialGradient>
      </defs>
      <g data-k="stage" clipPath="url(#ss-hole)">
        <rect x="-20" y="-300" width="430" height="710" fill="url(#ss-sky)" />
        <g fill="#ffeeb0">{Array.from({ length: 26 }, (_, i) => <circle key={i} data-k={'sky' + i} cx={(i * 83) % 400 - 5} cy={(i * 57) % 330 - 40} r={1.4 + (i % 3) * 0.8} />)}</g>
        {/* Searchlights behind the palace */}
        {[0, 1, 2].map((i) => <path key={i} data-k={'search' + i} d="M-7 0L-54 -560H54L7 0Z" fill="#ffd98a" opacity=".3" />)}
        <g data-k="palms"><Palm x={18} s={1.15} /><Palm x={372} s={-1.15} /></g>
        <circle data-k="door" cx="195" cy="380" r="150" fill="url(#ss-glow)" />
        <g data-k="palace"><Palace /></g>
        <rect x="-20" y="400" width="430" height="800" fill="url(#ss-floor)" />
        <path d="M-20 400H410" stroke={INK} strokeWidth="4" />
        <path data-k="tiles" fill="none" stroke="#ff9a7a" strokeWidth="2.5" opacity=".3" />
        {/* Red carpet: it comes to you, it does not wait */}
        <path data-k="rugEdge" fill={GOLD} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path data-k="rug" fill="url(#ss-rug)" />
        <path data-k="weave" fill="none" stroke="#ff8a7a" strokeWidth="2.5" opacity=".4" />
        <g data-k="roll" stroke={INK} strokeWidth="5">
          <path data-k="rollBody" fill="#c01a3c" strokeLinejoin="round" />
          <path data-k="rollShine" fill="none" stroke="#ff8d84" strokeLinecap="round" />
          <g data-k="rollL"><circle r="20" fill="#a01234" /><path d="M0 0Q6 -5 9 2Q8 12 -3 11Q-14 8 -12 -5Q-6 -16 8 -13" fill="none" stroke={GOLD} strokeWidth="3.5" /></g>
          <g data-k="rollR"><circle r="20" fill="#a01234" /><path d="M0 0Q6 -5 9 2Q8 12 -3 11Q-14 8 -12 -5Q-6 -16 8 -13" fill="none" stroke={GOLD} strokeWidth="3.5" /></g>
        </g>
        {/* Fans behind the ropes, far ones first */}
        {Array.from({ length: FANS }, (_, i) => (
          <g key={i} data-k={'fan' + i} fill={i % 2 ? '#3a1250' : '#4d185c'} stroke={i % 3 ? '#ff8a5c' : '#ffc85c'} strokeWidth="2.5" strokeLinejoin="round">
            <path d="M-34 130V34Q-32 8 0 8Q32 8 34 34V130Z" />
            <g data-k={'wave' + i}><path d="M24 34Q44 8 32 -36" fill="none" stroke={i % 2 ? '#3a1250' : '#4d185c'} strokeWidth="15" strokeLinecap="round" /><circle cx="31" cy="-42" r="10" /></g>
            <path d="M-20 -12Q-21 -38 0 -39Q21 -38 20 -12Q16 12 0 12Q-16 12 -20 -12Z" />
            {i % 4 === 0 && <path d="M-25 14Q-32 -46 0 -46Q32 -46 25 14Q34 24 20 26Q26 -14 14 -26Q-4 -20 -16 -28Q-24 -12 -20 26Q-32 24 -25 14Z" />}
            {i % 4 === 2 && <path d="M-32 -22Q0 -36 32 -22Q22 -28 18 -30Q17 -52 0 -52Q-17 -52 -18 -30Q-22 -28 -32 -22Z" />}
          </g>
        ))}
        {[0, 1].map((s) => (
          <g key={s}>
            {[0, 1, 2, 3].map((i) => (
              <g key={i}><path data-k={`rope${s}-${i}`} fill="none" stroke={INK} strokeLinecap="round" /><path data-k={`cord${s}-${i}`} fill="none" stroke={GOLD} strokeLinecap="round" /></g>
            ))}
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i} data-k={`post${s}-${i}`} stroke={INK} strokeWidth="5" strokeLinejoin="round">
                <ellipse rx="24" ry="8" fill="#c27608" /><path d="M-20 -3Q0 -12 20 -3L6 -8H-6Z" fill={GOLD} />
                <path d="M-5 -8H5V-98H-5Z" fill={GOLD} /><path d="M-1.500 -14V-92" stroke="#fff3a6" strokeWidth="3" />
                <path d="M-10 -98H10V-106H-10Z" fill={SUN} /><circle cy="-116" r="11" fill={SUN} /><path d="M-4 -120Q-2 -123 2 -123" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
              </g>
            ))}
          </g>
        ))}
        <g data-k="pool"><ellipse rx="150" ry="34" fill="#ffeaa0" opacity=".5" /><ellipse rx="104" ry="22" fill="#fff8d8" opacity=".55" /></g>
        <g data-k="burst">
          {Array.from({ length: 18 }, (_, i) => <path key={i} d="M0 0L-26 -620H26Z" transform={`rotate(${i * 20})`} fill={i % 2 ? SUN : '#ff9a3c'} opacity=".5" />)}
        </g>
        {Array.from({ length: FILM }, (_, i) => <g key={i} data-k={'film' + i}><FilmFrame i={i} /></g>)}
      </g>
    </Layer>
  )
})

/** House lights and gold, in front of the sign and behind the star. */
export const Beams = memo(function Beams() {
  return (
    <Layer>
      {[0, 1].map((s) => <path key={s} data-k={'beam' + s} d="M-12 0L-92 900H92L12 0Z" fill="url(#ss-beam)" />)}
      {Array.from({ length: GLITTER }, (_, i) => (
        <g key={i} data-k={'g' + i}>
          {i % 3 === 0 ? <path d={STAR5} fill={SUN} stroke={INK} strokeWidth="5" />
            : i % 3 === 1 ? <path d="M0 -14Q2 -2 13 0Q2 2 0 14Q-2 2 -13 0Q-2 -2 0 -14Z" fill="#fff8d0" />
              : <rect x="-8" y="-5" width="16" height="10" rx="1.500" fill={i % 2 ? GOLD : '#ff8a3c'} />}
        </g>
      ))}
    </Layer>
  )
})

/** Trousers, tails, arms and gloves under the player's own head. The collar is the origin. */
export const Suit = memo(function Suit() {
  return (
    <svg viewBox="-60 -108 120 120" className="actor-over star-suit" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${s * 13} 66)`}><g data-k={'leg' + s}>
          <path d="M-11 -6H11L9 44H-8Z" fill="#20264e" /><path d={`M${s * 7} 0L${s * 6} 40`} stroke={GOLD} strokeWidth="2.5" />
          <path d={`M-10 43H9Q${s * 16 + 4} 46 ${s > 0 ? 17 : 9} 55H${s > 0 ? -10 : -18}Q${s > 0 ? -12 : -14} 46 -10 43Z`} fill="#fff" />
        </g></g>
      ))}
      <g data-k="torso">
        <path d="M-40 12Q-24 -4 0 -4Q24 -4 40 12L35 74Q18 82 6 76L0 62L-6 76Q-18 82 -35 74Z" fill="#fff8ea" />
        <path d="M22 0Q34 4 40 12L35 74Q28 78 20 78Q30 40 22 0Z" fill="#e5cfae" stroke="none" />
        <path d="M-15 0L0 50L15 0Q0 -8 -15 0Z" fill="#fff" /><path d="M0 14V48" stroke={INK} strokeWidth="4" strokeDasharray=".1 11" />
        <path d="M-15 -2Q-24 12 -20 20L-14 22L-1 58L-14 -3ZM15 -2Q24 12 20 20L14 22L1 58L14 -3Z" fill={INK} strokeWidth="3" />
        <path d="M17 34L29 32L28 24L24 28L21 23L19 29L15 27Z" fill={ROSE} strokeWidth="3" />
        <path d="M-40 12Q-24 -4 0 -4Q24 -4 40 12L35 74Q18 82 6 76L0 62L-6 76Q-18 82 -35 74Z" fill="none" />
      </g>
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${s * 35} 14)`}><g data-k={'arm' + s}>
          <path d="M-8 -4Q0 -9 8 -4L7 22Q0 27 -7 22Z" fill="#fff8ea" />
          <g transform="translate(0 21)"><g data-k={'fore' + s}>
            <path d="M-7 -3Q0 -7 7 -3L6 22H-6Z" fill="#fff8ea" /><path d="M-6 21H6" stroke={GOLD} strokeWidth="4" />
            <path d="M-6 24Q-12 24 -11 31L-6 33Q-7 42 0 43Q9 43 8 33V24Z" fill="#fff" strokeWidth="4" /><path d="M0 35V41M4 34V39" strokeWidth="2.5" />
          </g></g>
        </g></g>
      ))}
    </svg>
  )
})

const COATS = ['#6a4bd0', '#1f9c97', '#d9622b', '#3a63c9']
const SKIN = ['#c98650', '#8a5230', '#dc9a62', '#a9683c']
/** One photographer, looking right from behind a camera. The origin is the chest. */
function Reporter({ i }: { i: number }) {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-46 190L-40 34Q-34 4 0 2Q32 4 38 34L46 190Z" fill={COATS[i]} />
      <path d="M-8 4L4 40L16 6Z" fill="#fff" /><path d="M4 12L-1 18L4 44L9 18Z" fill={ROSE} strokeWidth="3" />
      <path d="M-20 12L-6 60M24 12L10 60" stroke="#0c1230" strokeWidth="4" fill="none" />
      <g data-k={'nod' + i}>
        <path d="M-10 -12H14V10H-10Z" fill={SKIN[i]} />
        <path d="M-28 -36Q-30 -68 2 -69Q34 -68 33 -36Q32 -6 6 -4Q-26 -4 -28 -36Z" fill={SKIN[i]} />
        <path d="M-25 -36Q-37 -42 -36 -30Q-34 -20 -25 -24" fill={SKIN[i]} strokeWidth="4" />
        <path d="M2 -20Q14 -10 26 -20Q24 -6 13 -7Q4 -8 2 -20Z" fill="#6d1124" strokeWidth="4" /><path d="M5 -17Q14 -12 23 -17" stroke="#fff" strokeWidth="4" fill="none" />
        {i % 2 === 0 ? (
          <><path d="M-46 -48Q-4 -66 48 -50Q42 -40 30 -42Q0 -52 -30 -40Q-44 -38 -46 -48Z" fill="#8a4b28" /><path d="M-28 -52Q-30 -88 -10 -86Q2 -80 12 -87Q32 -88 32 -54Q0 -66 -28 -52Z" fill="#a9602f" /><path d="M-28 -56Q0 -68 32 -57" stroke={INK} strokeWidth="9" fill="none" />
            <path d="M-26 -62L-14 -86L2 -80L-10 -57Z" fill={CREAM} strokeWidth="4" /><path d="M-18 -66L-10 -80M-12 -64L-5 -76" stroke={ROSE} strokeWidth="3" /></>
        ) : (
          <><path d="M-34 -10Q-46 -34 -34 -56Q-30 -82 0 -80Q34 -80 34 -50Q18 -62 -2 -58Q-20 -54 -20 -32Q-16 -10 -26 0Q-34 0 -34 -10Z" fill={i === 1 ? '#6b2a1e' : '#1a1636'} /><path d="M-30 -62Q-2 -78 30 -64" stroke={i === 1 ? SUN : ROSE} strokeWidth="6" fill="none" /></>
        )}
      </g>
      <g data-k={'aim' + i}>
        <g transform="translate(16 6)"><g data-k={'kick' + i}><FlashDish /></g><g data-k={'pop' + i}><Pop /></g></g>
        <g transform="translate(22 66)"><PressCamera /></g>
        <path d="M-36 62Q-24 108 18 92" fill="none" strokeWidth="24" /><path d="M-36 62Q-24 108 18 92" fill="none" stroke={COATS[i]} strokeWidth="14" />
        <path d="M12 82Q22 76 32 84Q38 96 26 102Q14 104 10 96Z" fill={SKIN[i]} strokeWidth="4" />
      </g>
    </g>
  )
}

/** The house: curtains, the gilded frame around them and the wall that wide screens see. */
export const House = memo(function House() {
  return (
    <Layer>
      <defs>
        <pattern id="ss-damask" width="60" height="80" patternUnits="userSpaceOnUse"><rect width="60" height="80" fill="#5c0f34" /><path d="M30 6Q44 22 30 38Q16 22 30 6ZM30 38Q50 40 46 58Q34 58 30 38Q26 58 14 58Q10 40 30 38ZM0 46Q10 56 0 70M60 46Q50 56 60 70" fill="#7a1745" /></pattern>
        <linearGradient id="ss-gilt"><stop stopColor="#b86a06" /><stop offset=".35" stopColor="#ffe98a" /><stop offset=".7" stopColor="#ffb81c" /><stop offset="1" stopColor="#a85a04" /></linearGradient>
      </defs>
      {[0, 1].map((s) => (
        <g key={s} strokeLinejoin="round">
          {Array.from({ length: FOLDS }, (_, i) => (
            <g key={i}>
              <path data-k={`f${s}-${i}`} fill={i % 2 ? '#7a0f33' : WINE} stroke={INK} strokeWidth="3.5" />
              <path data-k={`sh${s}-${i}`} fill={PLUM} opacity=".55" />
              <path data-k={`hi${s}-${i}`} fill="none" stroke="#e8486a" strokeWidth="5" strokeLinecap="round" opacity=".75" />
              <path data-k={`hem${s}-${i}`} fill={GOLD} stroke={INK} strokeWidth="3.500" />
            </g>
          ))}
        </g>
      ))}
      <g data-k="frame" stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <rect x="-700" y="-400" width="690" height="1700" fill="url(#ss-damask)" /><rect x="400" y="-400" width="700" height="1700" fill="url(#ss-damask)" />
        {[0, 1].map((s) => (
          <g key={s} transform={s ? 'translate(390 0) scale(-1 1)' : undefined}>
            <rect x="-26" y="-400" width="44" height="1700" fill="url(#ss-gilt)" />
            <path d="M-14 -400V1300M-4 -400V1300M6 -400V1300" stroke="#a85a04" strokeWidth="3" />
          </g>
        ))}
        {/* Swags of velvet, then the gilded head of the frame */}
        {[-1, 0, 1].map((i) => (
          <g key={i} transform={`translate(${195 + i * 124} 92)`}><g data-k={'swag' + i}>
            <path d="M-66 -20Q-60 34 0 40Q60 34 66 -20Z" fill={WINE} />
            <path d="M-50 -12Q-40 20 0 24Q40 20 50 -12M-30 -12Q-22 6 0 9Q22 6 30 -12" fill="none" stroke={PLUM} strokeWidth="5" />
            <path d="M-64 -10Q-56 38 0 44Q56 38 64 -10" fill="none" stroke={GOLD} strokeWidth="8" strokeDasharray="4 3" />
          </g></g>
        ))}
        <path d="M-700 -400H1100V56Q1000 82 390 88H0Q-600 82 -700 56Z" fill="url(#ss-head)" />
        <linearGradient id="ss-head" x2="0" y2="1"><stop stopColor="#5a0a2c" /><stop offset="1" stopColor="#b01c46" /></linearGradient>
        <path d="M-700 60H1100V92H-700Z" fill={GOLD} /><path d="M-700 66H1100" stroke="#fff0a4" strokeWidth="4" />
        <path d="M20 40Q70 26 92 -2M370 40Q320 26 298 -2" fill="none" stroke={GOLD} strokeWidth="6" strokeLinecap="round" />
        <g transform="translate(195 58)"><g data-k="crest">
          <path d="M-70 24Q-60 -22 0 -42Q60 -22 70 24Z" fill={ROSE} /><path d="M-52 18Q-44 -12 0 -28Q44 -12 52 18Z" fill={PLUM} strokeWidth="4" />
          <g transform="scale(1.25)"><GoldStar edge={3} /></g>
        </g></g>
        {Array.from({ length: BULBS }, (_, i) => {
          // Up one column, across the head, down the other.
          const side = i < 14 ? 0 : i >= 26 ? 2 : 1
          const x = side === 0 ? 8 : side === 2 ? 382 : 28 + (i - 14) * 30.4
          const y = side === 0 ? 800 - i * 52 : side === 2 ? 124 + (i - 26) * 52 : 77
          return (
            <g key={i} transform={`translate(${x} ${y})`} strokeWidth="3">
              <circle r="7" fill="#7a4a14" /><g data-k={'bulb' + i}><circle r="14" fill={SUN} opacity=".38" stroke="none" /><circle r="7" fill="#fff6b8" /><circle cx="-2" cy="-2" r="2" fill="#fff" stroke="none" /></g>
            </g>
          )
        })}
      </g>
    </Layer>
  )
})

/** Everybody who came to take the picture. */
export const Press = memo(function Press() {
  return (
    <Layer>
      {Array.from({ length: PRESS }, (_, i) => <g key={i} data-k={'press' + i}><Reporter i={i} /></g>)}
    </Layer>
  )
})

/** The one frozen second: cream paper, tired inks and the small print. */
export const Poster = memo(function Poster() {
  return (
    <Layer>
      <defs><pattern id="ss-ink" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="3.500" cy="3.500" r="1.300" fill="#7a1f1f" opacity=".32" /></pattern></defs>
      <g data-k="poster">
        <rect x="-700" y="-400" width="1800" height="1700" fill="#ffcf7a" className="star-wash" />
        <rect x="-700" y="-400" width="1800" height="1700" fill="url(#ss-ink)" />
        <path fillRule="evenodd" d="M-700 -400H1100V1300H-700ZM17 102L120 99L250 103L374 99L371 300L375 520L372 742L240 739L130 743L16 740L19 500L15 260Z" fill="#f6e3ba" />
        <path d="M17 102L120 99L250 103L374 99L371 300L375 520L372 742L240 739L130 743L16 740L19 500L15 260Z" fill="none" stroke={INK} strokeWidth="4" />
        <path d="M18 686L372 678L372 742L240 739L130 743L16 740Z" fill={WINE} stroke={INK} strokeWidth="4" />
        <text x="195" y="724" textAnchor="middle" className="star-credit">إخراج الشلّة · إنتاج قشطة</text>
        <text x="195" y="72" textAnchor="middle" className="star-tonight">الليلة · العرض الأول</text>
        <path d="M0 130L40 124M360 96L392 108M340 742L392 726M20 760L60 752" stroke="#d9bd86" strokeWidth="3" />
      </g>
    </Layer>
  )
})

/** The camera that gets the shot, close enough to touch. */
export const BigCamera = memo(function BigCamera() {
  return (
    <Layer>
      <g data-k="big"><g transform="scale(-2.100 2.100)">
        <g transform="translate(-6 -62)"><g data-k="bigKick"><FlashDish /></g><g data-k="bigPop"><Pop /></g></g>
        <PressCamera />
        <g stroke={INK} strokeWidth="4" strokeLinejoin="round"><path d="M-54 120L-44 34L-14 26L4 120Z" fill="#3a63c9" /><path d="M-40 34Q-44 14 -28 12L-2 14Q8 18 2 26L-12 28L-10 38Q-26 46 -40 34Z" fill="#a9683c" /><path d="M-26 20H-4" strokeWidth="3" /><path d="M-46 44L-12 36" stroke="#fff" strokeWidth="6" /></g>
      </g></g>
    </Layer>
  )
})

/** What is left when the curtains have gone: a few stars and the landing. */
export const Encore = memo(function Encore() {
  return (
    <Layer>
      {Array.from({ length: 16 }, (_, i) => <g key={i} data-k={'e' + i}><path d={STAR5} fill={i % 3 ? SUN : '#fff'} stroke={INK} strokeWidth="6" /></g>)}
      {[0, 1].map((i) => <circle key={i} data-k={'ring' + i} fill="none" stroke={i ? ROSE : SUN} strokeWidth="7" />)}
    </Layer>
  )
})

/** The lit sign behind the player: a stepped marquee with its own running bulbs. Three circuits, as in the real ones. */
const RIM = 'M-168 58V-34Q-168 -52 -150 -52H-122V-74H-98V-104H98V-74H122V-52H150Q168 -52 168 -34V58Q168 76 150 76H-150Q-168 76 -168 58Z'
export const Marquee = memo(function Marquee() {
  return (
    <svg className="star-marquee" viewBox="-195 -110 390 200" width="390" height="200" strokeLinejoin="round">
      <g data-k="fanfare" fill={SUN} stroke={INK} strokeWidth="4">{[-60, -36, -12, 12, 36, 60].map((a) => <path key={a} d="M-5 -84L0 -132L5 -84Z" transform={`rotate(${a}) scale(1 1)`} />)}</g>
      <path d={RIM} fill={INK} stroke={INK} strokeWidth="22" /><path d={RIM} fill={GOLD} stroke={GOLD} strokeWidth="11" />
      <path d={RIM} fill="#3a1f86" stroke={INK} strokeWidth="4" />
      <path d="M-156 60V-28Q-156 -40 -146 -40H146Q156 -40 156 -28V60Q156 66 148 66H-148Q-156 66 -156 60Z" fill="#1f1257" stroke="none" />
      <path d="M-150 -34L-40 -34L-120 62H-150ZM-10 -34H20L-60 62H-90Z" fill="#4a2fa8" opacity=".55" />
      <g fill="none" strokeLinecap="round">
        <path d={RIM} stroke="#8a4a16" strokeWidth="9" strokeDasharray=".1 16.4" />
        {[0, 1, 2].map((i) => <path key={i} data-k={'run' + i} d={RIM} stroke="#fffbd0" strokeWidth="9" strokeDasharray=".1 49.400" strokeDashoffset={-16.5 * i} />)}
      </g>
      <g transform="translate(0 -112) scale(.8)"><g data-k="signStar"><GoldStar /></g></g>
      <path d={STAR5} transform="translate(-138 48) scale(.42)" fill={SUN} /><path d={STAR5} transform="translate(138 48) scale(.42)" fill={SUN} />
      <path d="M-140 -400V-54M140 -400V-54" stroke={INK} strokeWidth="8" /><path d="M-140 -400V-54M140 -400V-54" stroke={STEEL} strokeWidth="3" strokeDasharray="8 5" />
    </svg>
  )
})

/** Developed, stamped and ready for the front page. */
export const PHOTO = 'M-104 -128L-60 -131L0 -127L62 -131L105 -128L102 -60L106 10L102 80L105 131L40 128L-20 132L-70 128L-105 131L-102 60L-106 -10L-102 -70Z'
export const Print = memo(function Print() {
  return (
    <svg className="star-print" viewBox="-115 -140 230 280" width="230" height="280" strokeLinejoin="round">
      <defs><radialGradient id="ss-photo" cy=".4"><stop stopColor="#fff2a8" /><stop offset=".6" stopColor="#ffb43c" /><stop offset="1" stopColor="#c23a4e" /></radialGradient></defs>
      <path d={PHOTO} transform="translate(5 9)" fill={INK} opacity=".5" />
      <path d={PHOTO} fill="#fff6e0" stroke={INK} strokeWidth="6" />
      <rect x="-88" y="-112" width="176" height="186" fill="url(#ss-photo)" stroke={INK} strokeWidth="4" />
      <g transform="translate(0 -20)" fill="#fff5bf" opacity=".45">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 0L-10 -90H10Z" transform={`rotate(${i * 30})`} />)}</g>
      <path d="M-88 74V44Q-60 20 -40 24L0 60L40 24Q60 20 88 44V74Z" fill="#fff8ea" stroke={INK} strokeWidth="4" /><path d="M-22 30L0 66L22 30Z" fill={INK} />
    </svg>
  )
})
export const Stamp = memo(function Stamp() {
  return (
    <svg className="star-print" viewBox="-115 -140 230 280" width="230" height="280" strokeLinejoin="round">
      <text y="108" textAnchor="middle" className="star-caption">نجم الشبّاك</text>
      <path data-k="develop" d="M-88 -112H88V74H-88Z" fill="#fff6e0" />
      <g data-k="stamp"><circle r="42" fill={ROSE} stroke={INK} strokeWidth="5" /><circle r="34" fill="none" stroke={SUN} strokeWidth="4" strokeDasharray="2 5" /><g transform="scale(1.350)"><GoldStar edge={2.500} /></g></g>
    </svg>
  )
})
