/* Drawings of the alley: the tuk-tuk seen from the front, its driver's cap and everyone in its way. */
import type { ReactNode } from 'react'

export const INK = '#101935'
export const BLUE = '#2f6bec'
export const DEEP = '#2346ab'
export const YELLOW = '#ffc21f'
export const SUN = '#ffe35c'
export const ORANGE = '#ff6433'
export const TEAL = '#12a9a0'
export const CREAM = '#fff1d6'
export const LEDS = 9

const sides = [-1, 1] as const

/** Everything behind the passenger. The origin is on the ground between the wheels; one unit is one canvas unit. */
export function CarBack() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <ellipse data-k="shadow" rx="140" ry="15" fill="#3a1238" opacity=".45" stroke="none" />
      {sides.map((s) => (
        <g key={s} transform={`translate(${s * 99} 0)`}>
          <g data-k={'wheel' + s}>
            <rect x="-19" y="-70" width="38" height="70" rx="17" fill="#1b2546" />
            <path data-k={'tread' + s} d="M-10 -70V0M10 -70V0" stroke="#4c5f98" strokeWidth="9" strokeDasharray="5 9" strokeLinecap="butt" />
          </g>
        </g>
      ))}
      {sides.map((s) => (
        <g key={s} transform={`translate(${s * 107} -278)`}>
          <g data-k={'pen' + s}>
            <path d="M0 0V-84" strokeWidth="5" />
            <g transform="translate(0 -84)"><g data-k={'flag' + s}><path d={`M0 0Q${s * 18} -7 ${s * 44} 11L0 24Z`} fill={s < 0 ? ORANGE : TEAL} strokeWidth="4" /></g></g>
          </g>
        </g>
      ))}
      <g transform="translate(0 -284)">
        <g data-k="lid"><path d="M-66 6L-58 -52Q0 -66 58 -52L66 6Z" fill="#e8930f" /><path d="M-52 -2L-46 -40Q0 -50 46 -40L52 -2Z" fill={DEEP} strokeWidth="3" /></g>
      </g>
      {sides.map((s) => (
        <g key={s} transform={`translate(${s * 80} -282)`}>
          <g data-k={'speaker' + s}>
            <rect x="-29" y="-62" width="58" height="66" rx="9" fill="#3b2a63" />
            <path d="M-21 -55H4" stroke="#8f78cf" strokeWidth="4" />
            <circle cy="-24" r="19" fill={s < 0 ? TEAL : ORANGE} />
            <g transform="translate(0 -24)"><g data-k={'cone' + s}><circle r="12.5" fill={INK} strokeWidth="3" /><circle r="5" fill={SUN} strokeWidth="2" /></g></g>
            <circle cx="0" cy="-51" r="4.5" fill={SUN} strokeWidth="2.5" />
          </g>
        </g>
      ))}
    </g>
  )
}

/** Everything in front of the passenger: the roof edge they lean on, the face, the nose and the front wheel. */
export function CarFront({ id }: { id: string }) {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <linearGradient id={id + 'roof'} x2="0" y2="1"><stop stopColor="#ffe35c" /><stop offset="1" stopColor="#ffab12" /></linearGradient>
        <linearGradient id={id + 'nose'} x2="0" y2="1"><stop stopColor="#4a8bff" /><stop offset="1" stopColor="#2250cf" /></linearGradient>
        <linearGradient id={id + 'glass'} x2=".5" y2="1"><stop stopColor="#fffaf0" /><stop offset="1" stopColor="#ffdfae" /></linearGradient>
      </defs>
      {/* Hips over the back wheels */}
      <path d="M-122 -48Q-130 -148 -98 -160H98Q130 -148 122 -48Q106 -76 84 -52H-84Q-106 -76 -122 -48Z" fill={DEEP} />
      <path d="M-113 -84Q-116 -130 -101 -146M113 -84Q116 -130 101 -146" fill="none" stroke="#6ca3ff" strokeWidth="5" />
      {sides.map((s) => <g key={s} transform={`translate(${s * 107} -74)`}><rect x="-7" y="-9" width="14" height="18" rx="4" fill={ORANGE} strokeWidth="3" /></g>)}
      {/* Cabin */}
      <path d="M-104 -262H104V-138H-104Z" fill="#14204a" />
      <path d="M-98 -206Q-92 -222 -84 -218V-150H-98ZM98 -206Q92 -222 84 -218V-150H98Z" fill={ORANGE} strokeWidth="3" />
      <path d="M-107 -262V-140M107 -262V-140" strokeWidth="15" /><path d="M-107 -262V-140M107 -262V-140" stroke={YELLOW} strokeWidth="6" />
      <path d="M-86 -246Q0 -256 86 -246L92 -150Q0 -136 -92 -150Z" fill={`url(#${id}glass)`} strokeWidth="6" />
      <path d="M-74 -218L-66 -160M-58 -222L-50 -158" stroke="#fff" strokeWidth="8" opacity=".85" />
      <g transform="translate(0 -184)">
        <g data-k="gaze">
          {sides.map((s) => <g key={s} transform={`translate(${s * 38} 0)`}><g data-k={'eye' + s}><ellipse rx="8" ry="12.5" fill={INK} stroke="none" /><circle cx="-2" cy="-5" r="3" fill="#fff" stroke="none" /></g></g>)}
          {sides.map((s) => <g key={s} transform={`translate(${s * 38} -20)`}><g data-k={'brow' + s}><path d={`M${s * -22} 8L${s * 22} -7`} fill="none" strokeWidth="10" /></g></g>)}
          <path d="M-72 16l5 -7M-62 18l5 -7M58 18l5 -7M68 16l5 -7" stroke="#f08a5f" strokeWidth="4" />
        </g>
      </g>
      {/* The sun strip carries the title. */}
      <path d="M-86 -248Q0 -258 86 -248L88 -224Q0 -233 -88 -224Z" fill={DEEP} />
      <g transform="translate(0 -232)">
        <g data-k="bead"><path d="M0 0V24" strokeWidth="3" /><circle cy="31" r="9" fill={BLUE} strokeWidth="3.5" /><circle cy="31" r="4.5" fill="#fff" stroke="none" /><circle cy="31" r="2" fill={INK} stroke="none" /></g>
      </g>
      {/* Roof with its fringe and lights */}
      <g data-k="fringe">{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${-118 + i * 19.7} -250h19.7l-9.8 20Z`} fill={i % 2 ? TEAL : ORANGE} strokeWidth="3.5" />)}</g>
      <path d="M-127 -246Q-134 -284 -96 -290Q0 -302 96 -290Q134 -284 127 -246Q0 -262 -127 -246Z" fill={`url(#${id}roof)`} strokeWidth="6" />
      <path d="M-108 -273Q-60 -286 10 -286" fill="none" stroke="#fffbd2" strokeWidth="6" />
      {Array.from({ length: LEDS }, (_, i) => {
        const x = -104 + i * 26
        return <g key={i} transform={`translate(${x} ${-263 + (x / 104) ** 2 * 6})`}><circle r="6.5" fill="#8a4a16" strokeWidth="3" /><g data-k={'led' + i}><circle r="12" fill={i % 2 ? '#fff' : ORANGE} opacity=".4" stroke="none" /><circle r="5.5" fill={i % 2 ? '#fff' : '#ff8b61'} stroke="none" /></g></g>
      })}
      {/* Mirrors */}
      {sides.map((s) => (
        <g key={s} transform={`translate(${s * 106} -196)`}><g data-k={'mirror' + s}><path d={`M0 0Q${s * 20} -2 ${s * 26} -18`} fill="none" strokeWidth="7" /><ellipse cx={s * 28} cy="-28" rx="14" ry="17" fill="#9fc4ff" /><path d={`M${s * 28 - 6} -32q3 -7 9 -6`} stroke="#fff" strokeWidth="4" fill="none" /></g></g>
      ))}
      {/* Front wheel, then the nose over it */}
      <g data-k="wheel0"><rect x="-17" y="-58" width="34" height="58" rx="15" fill="#1b2546" />
      <path data-k="tread0" d="M-8 -58V0M8 -58V0" stroke="#4c5f98" strokeWidth="8" strokeDasharray="5 9" strokeLinecap="butt" /></g>
      <path d="M-96 -152Q0 -137 96 -152Q104 -118 84 -80Q66 -42 34 -38H-34Q-66 -42 -84 -80Q-104 -118 -96 -152Z" fill={`url(#${id}nose)`} strokeWidth="6" />
      <path d="M-84 -139Q0 -126 60 -135" fill="none" stroke="#9cc3ff" strokeWidth="5" />
      <path d="M-78 -84Q-62 -48 -32 -44H32Q62 -48 78 -84L62 -76Q48 -58 0 -58Q-48 -58 -62 -76Z" fill={YELLOW} strokeWidth="4" />
      <g transform="translate(0 -112)"><g data-k="mouth"><path d="M-25 -9Q0 1 25 -9Q20 17 0 18Q-20 17 -25 -9Z" fill="#6d1124" strokeWidth="4.5" /><path d="M-19 -5Q0 3 19 -5L17 1Q0 8 -17 1Z" fill="#fff" stroke="none" /><path d="M-11 13Q0 3 11 13Q0 19 -11 13Z" fill={ORANGE} stroke="none" /></g></g>
      {sides.map((s) => (
        <g key={s} transform={`translate(${s * 63} -113)`}>
          <circle r="22" fill={YELLOW} /><circle r="15" fill="#fffbe0" strokeWidth="4" />
          <g data-k={'lamp' + s}><circle r="35" fill={SUN} opacity=".8" stroke="none" /><circle r="24" fill="#fff" opacity=".85" stroke="none" /></g>
          <path d="M-7 -5q3 -5 8 -5" stroke="#fff" strokeWidth="4" fill="none" />
        </g>
      ))}
    </g>
  )
}

/** Fingers over the roof edge: the passenger is holding on. */
export function Grip() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
      {sides.map((s) => (
        <g key={s} transform={`translate(${s * 58} -290) rotate(${s * 5})`}><g data-k={'grip' + s}>
          {[-19, -6.5, 6.5, 19].map((x, i) => <rect key={x} x={x - 6.5} y={i % 3 ? -9 : -6} width="13" height="27" rx="6.5" fill="#c98650" />)}
          <path d="M-19 14v3M-6.5 12v3M6.5 12v3M19 14v3" stroke="#f3bd87" strokeWidth="3" strokeLinecap="round" />
        </g></g>
      ))}
    </g>
  )
}

/** Street cap worn backwards. Sits on its origin, 46 units wide, like the tarboosh. */
export function Cap() {
  return (
    <g stroke={INK} strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round">
      <path d="M17 -5Q34 -7 39 3Q30 9 16 6Z" fill={DEEP} />
      <path d="M-25 5Q-28 -27 0 -28Q28 -27 25 5Q0 13 -25 5Z" fill={BLUE} />
      <path d="M-9 -26Q-16 -10 -14 8M9 -26Q16 -10 14 8" fill="none" strokeWidth="2.4" />
      <path d="M-25 5Q-28 -27 -9 -26Q-16 -10 -14 8Z" fill={YELLOW} />
      <path d="M-13 5Q0 -10 13 5Q0 10 -13 5Z" fill={INK} strokeWidth="2" /><path d="M-14 5Q0 11 14 5" fill="none" stroke={SUN} strokeWidth="3.4" />
      <circle cy="-28" r="3.8" fill={ORANGE} strokeWidth="2.8" />
      <path d="M-18 -15q2 -5 6 -7" stroke="#fff" strokeWidth="3.4" fill="none" />
    </g>
  )
}

/** Someone from the alley, feet on the origin, about 190 units tall. Arms turn at the shoulder. */
export function Person({ k, skin, top, legs, hair, robe, moustache }: {
  k: string; skin: string; top: string; legs: string; hair: ReactNode; robe?: boolean; moustache?: boolean
}) {
  const arm = (key: string, s: number) => (
    <g transform={`translate(${s * 27} -106)`}><g data-k={k + key}>
      <path d={`M0 0Q${s * 20} -20 ${s * 13} -54`} fill="none" strokeWidth="21" /><path d={`M0 0Q${s * 20} -20 ${s * 13} -54`} fill="none" stroke={skin} strokeWidth="12" />
      <path d={`M0 0Q${s * 9} -9 ${s * 13} -19`} fill="none" strokeWidth="25" /><path d={`M0 0Q${s * 9} -9 ${s * 13} -19`} fill="none" stroke={top} strokeWidth="16" />
      <path d={`M${s * 13 - 11} -56Q${s * 13 - 12} -77 ${s * 13} -76Q${s * 13 + 13} -76 ${s * 13 + 11} -56Q${s * 13} -48 ${s * 13 - 11} -56Z`} fill={skin} strokeWidth="4" />
    </g></g>
  )
  return (
    <g data-k={k} stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      {robe ? <path d="M-30 -112Q0 -124 30 -112L39 -10Q0 4 -39 -10Z" fill={top} /> : (
        <>
          <path d="M-22 -58L-25 -6H-5L0 -40L5 -6H25L22 -58Z" fill={legs} />
          <path d="M-31 -112Q0 -124 31 -112L25 -48Q0 -40 -25 -48Z" fill={top} />
        </>
      )}
      <path d="M-27 -7Q-12 -12 -5 -3V2H-31ZM27 -7Q12 -12 5 -3V2H31Z" fill="#7a3b2a" strokeWidth="4" />
      {robe && <path d="M0 -114V-78M-17 -100L-23 -14M17 -100L23 -14" stroke={INK} strokeWidth="3" opacity=".45" />}
      {arm('A', -1)}{arm('B', 1)}
      <g transform="translate(0 -114)"><g data-k={k + 'H'}>
        <path d="M-9 6V-10H9V6Q0 13 -9 6Z" fill={skin} strokeWidth="4" />
        <path d="M-27 -30Q-29 -64 0 -65Q29 -64 27 -30Q23 -4 0 -4Q-23 -4 -27 -30Z" fill={skin} />
        <path d="M-27 -36Q-37 -39 -35 -28Q-33 -21 -26 -25ZM27 -36Q37 -39 35 -28Q33 -21 26 -25Z" fill={skin} strokeWidth="4" />
        <circle cx="-10" cy="-37" r="6.5" fill="#fff" strokeWidth="3" /><circle cx="10" cy="-37" r="6.5" fill="#fff" strokeWidth="3" />
        <g data-k={k + 'E'}><circle cx="-10" cy="-37" r="2.8" fill={INK} stroke="none" /><circle cx="10" cy="-37" r="2.8" fill={INK} stroke="none" /></g>
        <path d="M-18 -49l12 -3M6 -52l12 3" strokeWidth="4.5" />
        <g transform="translate(0 -17)"><g data-k={k + 'M'}><ellipse rx="8.5" ry="8" fill="#6d1124" strokeWidth="3.5" /><path d="M-5 4Q0 0 5 4Q0 9 -5 4Z" fill="#ff7d6b" stroke="none" /></g></g>
        {moustache && <path d="M-16 -22Q-8 -31 0 -26Q8 -31 16 -22Q8 -19 0 -22Q-8 -19 -16 -22Z" fill={INK} strokeWidth="2" />}
        {hair}
      </g></g>
    </g>
  )
}

export function Loaf() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <ellipse rx="19" ry="13" fill="#e9a64c" /><path d="M-13 -3Q-3 -10 9 -7" stroke="#ffe0a3" strokeWidth="4" fill="none" /><path d="M-6 3h2M4 1h2M0 6h1" stroke="#a5611d" strokeWidth="3.5" />
    </g>
  )
}

/** Palm-rib bread rack, carried on the head. */
export function Rack() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-66 0H66L60 13H-60Z" fill="#d99a4b" /><path d="M-66 -9H66" stroke={INK} strokeWidth="9" /><path d="M-66 -9H66" stroke="#f4c987" strokeWidth="4" />
      <path d="M-44 0V12M-22 0V12M0 0V12M22 0V12M44 0V12" strokeWidth="3.5" />
    </g>
  )
}

export function Orange() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinecap="round">
      <circle r="13" fill="#ff9a1f" /><path d="M-7 -3Q-5 -8 0 -9" stroke="#ffdc8a" strokeWidth="4" fill="none" /><path d="M1 -12Q10 -22 17 -14Q10 -8 1 -12Z" fill="#3fae54" strokeWidth="3" />
    </g>
  )
}

export function Crate() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
      <path d="M-50 -46H50L45 0H-45Z" fill="#a65f2c" /><path d="M-54 -46H54V-32H-54ZM-50 -25H50V-13H-50Z" fill="#dc9a50" /><path d="M-36 -39h2M34 -39h2M-34 -19h2M32 -19h2" strokeWidth="4" strokeLinecap="round" />
    </g>
  )
}

/** Baladi hen with an opinion about traffic. Feet on the origin, facing right. */
export function Hen() {
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <g data-k="henLegs"><path d="M-6 -14L-10 0H-17M-10 0H-3M7 -14L6 0H-1M6 0H13" fill="none" stroke={INK} strokeWidth="8" /><path d="M-6 -14L-10 0H-17M-10 0H-3M7 -14L6 0H-1M6 0H13" fill="none" stroke={YELLOW} strokeWidth="3.5" /></g>
      <path d="M-24 -30Q-44 -36 -43 -58Q-34 -56 -32 -50Q-32 -62 -23 -64Q-20 -52 -12 -46Z" fill="#b8431f" />
      <path d="M-27 -32Q-24 -50 -2 -46Q18 -48 25 -34Q26 -10 2 -10Q-23 -10 -27 -32Z" fill="#fff" />
      <g transform="translate(15 -36)"><g data-k="henHead">
        <path d="M-12 10Q-10 -24 2 -30Q18 -30 18 -14Q14 4 8 12Z" fill="#fff" />
        <path d="M-3 -28Q-8 -40 1 -39Q4 -46 9 -39Q17 -42 15 -29Q6 -34 -3 -28Z" fill="#e4312b" strokeWidth="3.5" />
        <path d="M17 -20L30 -14L17 -9Z" fill={YELLOW} strokeWidth="3.5" /><path d="M15 -9Q21 -4 16 3Q10 0 11 -8Z" fill="#e4312b" strokeWidth="3" />
        <circle cx="9" cy="-18" r="4.8" fill="#fff" strokeWidth="2.5" /><circle cx="10.4" cy="-18" r="2" fill={INK} stroke="none" />
      </g></g>
      <g transform="translate(-6 -34)"><g data-k="henWing"><path d="M8 -4Q-6 22 -28 10Q-20 8 -21 2Q-30 2 -30 -6Q-12 -14 8 -4Z" fill="#ffe2bd" /></g></g>
    </g>
  )
}

/** A rolling comic cloud, 60 units across. */
export function Puff({ tone = 0 }: { tone?: number }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M-44 20Q-62 6 -46 -10Q-48 -34 -22 -32Q-8 -52 14 -38Q38 -42 40 -18Q60 -6 46 14Q42 34 18 28Q0 42 -16 29Q-34 36 -44 20Z" fill={['#fff3d9', '#ffe0ae', '#fbc98a'][tone]} stroke="#8a4526" strokeWidth="4.5" />
      <path d="M-26 6Q-28 -14 -10 -13Q4 -10 -2 2M10 12Q30 14 28 -4Q24 -16 12 -12" fill="none" stroke="#d98d50" strokeWidth="4.5" />
    </g>
  )
}
