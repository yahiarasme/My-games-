import { memo, type ReactNode } from 'react'
import { STAR } from '../shapes'
import { BLUE, CarBack, CarFront, Crate, CREAM, DEEP, Grip, Hen, INK, Loaf, Orange, ORANGE, Person, Puff, Rack, SUN, TEAL, YELLOW } from './props'

/** Buildings on each side, near ones last so that they cover the far ones. */
export const BAYS = 12
export const ORANGES = 15
export const LOAVES = 8
export const DUST = 18
export const CLOUDS = 28
export const STREAKS = 22
export const SPARKS = 14
export const CLOTHES = 6
export const COBBLES = 11

function Layer({ children }: { children: ReactNode }) {
  return <svg className="tuk-layer" viewBox="0 0 390 844" width="390" height="844">{children}</svg>
}

/** The street breaks through the lobby in the shape of a car horn. */
const BLARE = Array.from({ length: 36 }, (_, i) => {
  const r = i % 2 ? 100 : [66, 78, 71][i % 3]!
  const a = (i / 36) * Math.PI * 2
  return `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`
}).join('') + 'Z'

const WALLS = ['#ef6b4a', '#14a39c', '#f2a03d', '#d9487a', '#5a7fe0', '#f7c15a']
const SHADE = ['#b8402f', '#0c7078', '#c06a1e', '#97285a', '#3a55b0', '#cf8d2c']

function Bay({ i, s }: { i: number; s: 0 | 1 }) {
  const c = (i * 2 + s * 3) % WALLS.length
  const k = `${s}-${i}`
  return (
    <g data-k={'bay' + k} stroke={INK} strokeWidth="4" strokeLinejoin="round">
      <path data-k={'face' + k} fill={SHADE[c]} />
      <path data-k={'wall' + k} fill={WALLS[c]} />
      <path data-k={'trim' + k} fill={CREAM} strokeWidth="3" />
      <path data-k={'glass' + k} fill="#ffe28a" strokeWidth="3.5" />
      <path data-k={'shut' + k} fill={i % 2 ? '#0b7f86' : '#8a3a22'} strokeWidth="3" />
      <path data-k={'shop' + k} fill="#4b1a3c" strokeWidth="3.5" />
      <path data-k={'goods' + k} fill={['#ff9a1f', '#8bc53f', '#ffe35c'][i % 3]} strokeWidth="3" />
      <path data-k={'end' + k} fill={SHADE[(c + 2) % 6]} strokeWidth="3.5" />
      <path data-k={'awn' + k} fill="#fff" strokeWidth="3.5" />
      <path data-k={'band' + k} fill={i % 2 ? '#e4312b' : BLUE} stroke="none" />
      <path data-k={'rail' + k} fill={i % 2 ? YELLOW : TEAL} strokeWidth="3.5" />
    </g>
  )
}

const CLOTH: ReactNode[] = [
  <path d="M-19 0H19L30 11L22 22L17 17V52H-17V17L-22 22L-30 11Z" fill="#e4312b" />,
  <><path d="M-34 0H34V58Q17 52 0 58Q-17 64 -34 58Z" fill={SUN} /><path d="M-34 18H34M-34 36H34" stroke={ORANGE} strokeWidth="5" /></>,
  <><path d="M-20 0H20L34 26L24 32L17 20L24 82H-24L-17 20L-24 32L-34 26Z" fill="#7fb2ff" /><path d="M0 0V80M-10 20V80M10 20V80" stroke="#fff" strokeWidth="3" /></>,
  <><path d="M-14 0H-2V20Q-2 32 -16 32Q-22 28 -14 20Z" fill={TEAL} /><path d="M6 0H18V20Q18 32 4 32Q-2 28 6 20Z" fill={TEAL} /></>,
  <><path d="M-22 0H22L26 42H5L0 18L-5 42H-26Z" fill={DEEP} /><path d="M-20 7H20" stroke="#fff" strokeWidth="4" /></>,
  <><path d="M-30 0H30V44H-30Z" fill="#ff7fb5" /><path d="M-18 12l6 7 -6 7 -6 -7ZM8 12l6 7 -6 7 -6 -7Z" fill="#fff" stroke="none" /></>,
]

const HAIR = {
  curls: <path d="M-30 -40Q-40 -58 -24 -64Q-20 -80 -4 -74Q12 -84 22 -69Q38 -64 30 -40Q22 -54 6 -54Q-14 -54 -30 -40Z" fill={INK} />,
  scarf: <path fillRule="evenodd" d="M-31 0Q-40 -70 0 -73Q40 -70 31 0Q0 12 -31 0ZM-22 -34Q-20 -7 0 -7Q20 -7 22 -34Q20 -56 0 -56Q-20 -56 -22 -34Z" fill="#7b2fb4" />,
  turban: <><path d="M-31 -44Q-40 -72 -10 -76Q26 -84 34 -60Q36 -48 29 -43Q4 -57 -31 -44Z" fill="#fff" /><path d="M-26 -52Q0 -72 30 -56M-16 -68Q8 -72 22 -50" stroke="#a9b4d6" strokeWidth="3.5" fill="none" /></>,
  boy: <path d="M-29 -42Q-34 -72 0 -73Q34 -72 29 -42L16 -56L6 -48L-4 -57L-14 -48Z" fill="#6b3318" />,
}

export const Alley = memo(function Alley() {
  return (
    <Layer>
      <defs>
        <clipPath id="tk-iris"><path data-k="iris" d={BLARE} /></clipPath>
        <linearGradient id="tk-sky" x2="0" y2="1"><stop stopColor="#ff8a24" /><stop offset=".55" stopColor="#ffc93a" /><stop offset="1" stopColor="#fff0a8" /></linearGradient>
        <linearGradient id="tk-road" x2="0" y2="1"><stop stopColor="#e9a25c" /><stop offset=".3" stopColor="#a4574a" /><stop offset="1" stopColor="#6d3150" /></linearGradient>
        <pattern id="tk-dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><circle r="1.6" cx="4.5" cy="4.5" fill="#e4551d" opacity=".34" /></pattern>
      </defs>
      <path data-k="rim2" d={BLARE} fill={INK} />
      <path data-k="rim" d={BLARE} fill={SUN} />
      <g clipPath="url(#tk-iris)">
        <rect x="-400" y="-300" width="1190" height="1500" fill="url(#tk-sky)" />
        <g data-k="rays" fill="#fff3a0" opacity=".6">{Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 0L-70 -900H70Z" transform={`rotate(${i * 22.5})`} />)}</g>
        <rect x="-400" y="-300" width="1190" height="760" fill="url(#tk-dots)" />
        {/* The old city at the end of the alley */}
        <g fill="#f08a3c" stroke="#a9441f" strokeWidth="3" strokeLinejoin="round">
          <path d="M120 440V392H138V376H156V392H168V360Q168 338 188 334V324Q208 338 208 360V392H222V300H219V292H222V280Q227 268 232 280V292H235V300H232V392H250V380H272V440Z" />
        </g>
        <path d="M-400 430H790V1200H-400Z" fill="url(#tk-road)" />
        <path d="M195 430L-560 1200M195 430L950 1200" stroke={INK} strokeWidth="5" />
        {Array.from({ length: COBBLES }, (_, i) => <path key={i} data-k={'cob' + i} fill="none" stroke="#ffc98a" strokeLinecap="round" opacity=".6" />)}
        {([0, 1] as const).map((s) => <g key={s}>{Array.from({ length: BAYS }, (_, i) => <Bay key={i} i={i} s={s} />)}</g>)}
        {[1, 0].map((n) => (
          <g key={n} data-k={'line' + n}>
            <path data-k={'rope' + n} fill="none" stroke={INK} strokeWidth="4" />
            {CLOTH.map((cloth, i) => <g key={i} data-k={`cl${n}-${i}`} stroke={INK} strokeWidth="4.5" strokeLinejoin="round">{cloth}<path d="M-12 -7V6M12 -7V6" stroke={INK} strokeWidth="9" strokeLinecap="round" /><path d="M-12 -6V5M12 -6V5" stroke="#f4c987" strokeWidth="4" strokeLinecap="round" /></g>)}
          </g>
        ))}
        <g data-k="streaks" fill="#fff8d8">{Array.from({ length: STREAKS }, (_, i) => <path key={i} data-k={'st' + i} d="M60 0L250 -3.5V3.5Z" />)}</g>
        <Person k="auntie" skin="#dc9a62" top="#e2467e" legs={DEEP} robe hair={HAIR.scarf} />
        <Person k="uncle" skin="#a9683c" top="#8fd0e8" legs={DEEP} robe moustache hair={HAIR.turban} />
        <Person k="boy" skin="#c98650" top={TEAL} legs="#33407a" hair={HAIR.boy} />
        <g data-k="crates"><g transform="translate(6 0)"><Crate /></g><g data-k="crateTop"><Crate /></g></g>
        <Person k="baker" skin="#b87443" top="#fff" legs="#7c5a3a" hair={HAIR.curls} />
        <g data-k="rack"><Rack /></g>
        <g data-k="basket" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M0 -420V0M0 0L-19 26M0 0L19 26" fill="none" />
          <path d="M-14 28Q-10 12 -2 26Q6 8 12 28Z" fill="#54b34a" /><circle cx="4" cy="25" r="9" fill="#e4312b" />
          <path d="M-27 28H27L20 58Q0 66 -20 58Z" fill="#e0a052" /><path d="M-23 40H23M-9 30L-6 60M9 30L6 60" strokeWidth="3" />
        </g>
      </g>
      <g data-k="carBack"><CarBack /></g>
    </Layer>
  )
})

export const Bonnet = memo(function Bonnet() {
  return (
    <Layer>
      <g data-k="car"><CarFront id="tk-" /><Grip /></g>
      <g data-k="hen"><Hen /></g>
    </Layer>
  )
})

export const Flying = memo(function Flying() {
  return (
    <Layer>
      {Array.from({ length: DUST }, (_, i) => <g key={i} data-k={'d' + i}><Puff tone={i % 3} /></g>)}
      {Array.from({ length: LOAVES }, (_, i) => <g key={i} data-k={'loaf' + i}><Loaf /></g>)}
      {Array.from({ length: ORANGES }, (_, i) => <g key={i} data-k={'or' + i}><Orange /></g>)}
      {Array.from({ length: SPARKS }, (_, i) => <path key={i} data-k={'sp' + i} d={STAR} fill={[SUN, '#fff', ORANGE][i % 3]} stroke={INK} strokeWidth="4" />)}
      {[0, 1].map((i) => (
        <g key={i} data-k={'toot' + i}>
          <path d={BLARE} transform="scale(.62 .5)" fill={i ? YELLOW : ORANGE} stroke={INK} strokeWidth="9" strokeLinejoin="round" />
          <text textAnchor="middle" y="11" className="tuk-toot">تيت!</text>
        </g>
      ))}
    </Layer>
  )
})

/** The jagged shout behind the words. */
export const Shout = memo(function Shout() {
  return (
    <svg className="tuk-shout" viewBox="-190 -80 380 160" width="380" height="160">
      <path d="M-164 -20L-184 -50L-142 -46L-136 -74L-98 -54L-66 -78L-40 -56L4 -79L30 -57L74 -76L92 -53L138 -70L142 -42L183 -42L160 -14L186 10L154 22L168 50L128 44L112 68L78 49L52 60L28 78L18 51L-34 67L-54 48L-96 68L-110 44L-154 56L-148 26L-186 14Z" fill={ORANGE} stroke={INK} strokeWidth="7" strokeLinejoin="round" />
      <path d="M-146 -18L-126 -40L-94 -40M146 18L120 34" stroke="#ffb08c" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
})

/** Dust thick enough to change scenes behind. */
export const Clouds = memo(function Clouds() {
  return (
    <Layer>
      {Array.from({ length: CLOUDS }, (_, i) => <g key={i} data-k={'big' + i}><Puff tone={i % 3} /></g>)}
      {[0, 1, 2].map((i) => <circle key={i} data-k={'ring' + i} fill="none" stroke={[SUN, ORANGE, BLUE][i]} strokeWidth="7" />)}
    </Layer>
  )
})
