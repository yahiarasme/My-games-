import { memo, type ReactNode } from 'react'
import { AMBER, BOLT, CREAM, CYAN, Flame, FIRE, FrontBike, FrontBikeBack, INK, PINK, RED, Rider, SideBike, Smoke, SUN, VIOLET } from './props'

export const HOUSES = 14
export const DUST = 16
export const SMOKE = 26
export const PAPERS = 9
export const LINES = 26
export const SPARKS = 20
export const FLAMES = 8
export const BOLTS = 4
export const PUFFS = 7
export const RAYS = 28

function Layer({ children }: { children: ReactNode }) {
  return <svg className="bike-layer" viewBox="0 0 390 844" width="390" height="844">{children}</svg>
}

/** The picture closes like a skid: long teeth on one side, short ones on the other. */
const TEAR = Array.from({ length: 34 }, (_, i) => {
  const r = i % 2 ? 100 : [58, 80, 70][i % 3]!
  const a = (i / 34) * Math.PI * 2
  return `${i ? 'L' : 'M'}${(Math.cos(a) * r * 1.25).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`
}).join('') + 'Z'

const WALLS = ['#2b5fa8', '#23808f', '#4a4aa8', '#2f6fb8', '#1f6f86', '#5a4fb0', '#3569a0']
const TRIM = ['#1d4480', '#155c6a', '#33337e', '#1f4f8c', '#134f62', '#403884', '#234c78']
const LAUNDRY: ReactNode[] = [
  <path d="M-17 0H17L27 10L19 20L15 16V46H-15V16L-19 20L-27 10Z" fill={RED} />,
  <><path d="M-20 0H20L24 38H5L0 16L-5 38H-24Z" fill="#fff" /><path d="M-19 7H19" stroke={PINK} strokeWidth="4" /></>,
  <><path d="M-26 0H26V50Q12 45 0 50Q-14 55 -26 50Z" fill={SUN} /><path d="M-26 15H26M-26 30H26" stroke={FIRE} strokeWidth="5" /></>,
  <><path d="M-17 0H17L29 24L20 29L14 17L20 66H-20L-14 17L-20 29L-29 24Z" fill="#9fe6ff" /><path d="M0 0V64" stroke="#fff" strokeWidth="3" /></>,
]

function House({ i }: { i: number }) {
  const c = i % WALLS.length
  const h = 300 + ((i * 67) % 130)
  const balcony = i % 3
  return (
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
      <rect y={-h} width="122" height={h + 6} fill={WALLS[c]} /><rect x="106" y={-h} width="16" height={h + 6} fill={TRIM[c]} stroke="none" />
      <path d={`M-5 ${-h - 10}H127V${-h + 5}H-5Z`} fill={TRIM[c]} />
      {i % 2 === 0 && <path d={`M22 ${-h - 10}V${-h - 28}Q34 ${-h - 34} 46 ${-h - 28}V${-h - 10}M74 ${-h - 10}V${-h - 42}M62 ${-h - 52}Q80 ${-h - 28} 92 ${-h - 48}Q78 ${-h - 44} 62 ${-h - 52}Z`} fill={TRIM[c]} />}
      {[0, 1, 2].map((r) => [0, 1].map((n) => (
        <g key={r + '-' + n} transform={`translate(${18 + n * 50} ${-h + 30 + r * 88})`}>
          <path d="M0 0Q14 -10 28 0V38H0Z" fill={(i + r * 2 + n) % 3 ? '#ffd35c' : '#16285e'} strokeWidth="3.500" /><path d="M14 -5V38M0 18H28" strokeWidth="2.500" />
          {(i + r + n) % 4 === 1 && <path d="M7 38V22Q7 12 14 12Q21 12 21 22V38Z" fill={INK} stroke="none" />}
        </g>
      )))}
      <g transform={`translate(4 ${-h + 74 + balcony * 88})`}>
        <path d="M-6 0H118V7H-6Z" fill={CREAM} strokeWidth="3.500" /><path d="M-2 -25H114V0H-2Z" fill={['#e0457b', '#f08a24', '#18b3a6'][balcony]} strokeWidth="3.500" />
        <path d="M10 -22V-3M24 -22V-3M38 -22V-3M52 -22V-3M66 -22V-3M80 -22V-3M94 -22V-3M106 -22V-3" stroke="#fff" strokeWidth="3" opacity=".6" />
      </g>
      {/* Shop on the ground floor, shut for the night */}
      <path d="M12 -62H100V4H12Z" fill="#5570b8" /><path d="M14 -52H98M14 -42H98M14 -32H98M14 -22H98M14 -12H98" stroke="#3a5296" strokeWidth="3" />
      <path d="M6 -80H106V-60H6Z" fill={[RED, AMBER, '#18b3a6', VIOLET][i % 4]} />
      {i % 2 === 1 && <path d="M30 -30l10 -9l8 9l12 -10l10 10" stroke={PINK} strokeWidth="5" fill="none" strokeLinecap="round" />}
    </g>
  )
}

export const Street = memo(function Street() {
  return (
    <Layer>
      <defs>
        <clipPath id="bk-hole"><path data-k="wipe" /><path data-k="iris" d={TEAR} /></clipPath>
        <linearGradient id="bk-sky" x2="0" y2="1"><stop stopColor="#0b1140" /><stop offset=".5" stopColor="#1b3f96" /><stop offset="1" stopColor="#2fc4d6" /></linearGradient>
        <linearGradient id="bk-road" x2="0" y2="1"><stop stopColor="#3f4a86" /><stop offset=".35" stopColor="#2a2f63" /><stop offset="1" stopColor="#14183c" /></linearGradient>
        <radialGradient id="bk-glow"><stop stopColor="#c9f8ff" stopOpacity=".95" /><stop offset=".35" stopColor={CYAN} stopOpacity=".7" /><stop offset=".7" stopColor={VIOLET} stopOpacity=".5" /><stop offset="1" stopColor={VIOLET} stopOpacity="0" /></radialGradient>
        <radialGradient id="bk-lamp"><stop stopColor="#fff" /><stop offset=".25" stopColor="#fff6b0" stopOpacity=".85" /><stop offset="1" stopColor="#ffe04a" stopOpacity="0" /></radialGradient>
        <pattern id="bk-dots" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle r="1.700" cx="5" cy="5" fill="#7fe9ff" opacity=".22" /></pattern>
      </defs>
      <path data-k="rim" d={TEAR} fill={CYAN} stroke={INK} strokeWidth="5" />
      <g clipPath="url(#bk-hole)">
        <rect x="-700" y="-400" width="1800" height="1060" fill="url(#bk-sky)" /><rect x="-700" y="-400" width="1800" height="1000" fill="url(#bk-dots)" />
        <circle cx="306" cy="122" r="37" fill="#fff3bf" /><path d="M296 104q8 6 2 14M318 128q-8 4 -4 12" stroke="#e8cf86" strokeWidth="5" fill="none" strokeLinecap="round" />
        <g data-k="far" fill="#17307a">{Array.from({ length: 24 }, (_, i) => <path key={i} d={`M${-640 + i * 70} 640V${330 - ((i * 53) % 90)}h${46 + (i % 3) * 10}v${i % 4 ? 0 : -26}h12V640Z`} />)}</g>
        {Array.from({ length: HOUSES }, (_, i) => <g key={i} data-k={'house' + i}><House i={i} /></g>)}
        {[0, 1].map((n) => (
          <g key={n} data-k={'line' + n} stroke={INK} strokeWidth="4" strokeLinejoin="round">
            <path d="M-150 -14Q0 40 150 -14" fill="none" />
            {[-96, -34, 32, 96].map((x, i) => <g key={x} transform={`translate(${x} ${12 - (x / 150) ** 2 * 26})`}><g data-k={`cloth${n}-${i}`}>{LAUNDRY[(i + n * 2) % 4]}</g></g>)}
          </g>
        ))}
        <rect x="-700" y="588" width="1800" height="700" fill="url(#bk-road)" />
        {/* The kerb, painted black and yellow like every kerb worth hitting */}
        <path d="M-700 582H1100V606H-700Z" fill={INK} /><g data-k="kerb"><path d="M-900 594H1300" stroke={SUN} strokeWidth="16" strokeDasharray="40 40" /></g><path d="M-700 582H1100M-700 606H1100" stroke={INK} strokeWidth="4" />
        <g data-k="dash"><path d="M-900 762H1300" stroke="#ffd34a" strokeWidth="9" strokeDasharray="84 66" /><path d="M-900 640H1300" stroke="#6a76c4" strokeWidth="4" strokeDasharray="30 90" /></g>
        <path data-k="skid" fill="none" stroke="#0a0d26" strokeWidth="19" strokeLinecap="round" /><path data-k="skid2" fill="none" stroke="#4a5398" strokeWidth="4" strokeDasharray="7 8" />
        <g data-k="rays" fill="#bdf6ff">{Array.from({ length: RAYS }, (_, i) => <path key={i} data-k={'ray' + i} d="M150 0L900 -9V9Z" />)}</g>
        {Array.from({ length: LINES }, (_, i) => <path key={i} data-k={'sl' + i} d="M0 0L-190 -3.500V3.500Z" fill={i % 4 ? '#e9fbff' : [CYAN, PINK][i % 2]} />)}
      </g>
    </Layer>
  )
})

/** The neighbour nobody asked. The kerb under the paws is the origin. */
export const Warning = memo(function Warning() {
  return (
    <Layer>
      <g data-k="porch"><path d="M-260 0H650V26H-260Z" fill={INK} /><path d="M-240 13H650" stroke={SUN} strokeWidth="16" strokeDasharray="40 40" /><path d="M-260 0H650M-260 26H650" stroke={INK} strokeWidth="4" /></g>
      <path data-k="cone" d="M0 0L-520 -120V170Z" fill="#fff6b0" opacity=".3" />
      {[0, 1].map((i) => <g key={i} data-k={'far' + i}><circle r="100" fill="url(#bk-lamp)" /><circle r="15" fill="#fff" stroke={INK} strokeWidth="5" /></g>)}
      <g data-k="cat" stroke={INK} strokeWidth="4.500" strokeLinejoin="round" strokeLinecap="round">
        <g data-k="sit">
          <path data-k="tail" d="M-20 -8Q-52 -2 -46 -30Q-42 -42 -34 -34" fill="none" strokeWidth="13" /><path data-k="tail2" d="M-20 -8Q-52 -2 -46 -30Q-42 -42 -34 -34" fill="none" stroke="#8792b8" strokeWidth="5" />
          <path d="M-24 0Q-28 -34 -8 -46H14Q26 -30 22 0Z" fill="#8792b8" /><path d="M2 -34Q14 -30 12 -4H-2Q-6 -24 2 -34Z" fill="#fff" stroke="none" /><path d="M-4 0V-14M10 0V-14M-22 -20L-12 -18M-20 -30L-10 -27" strokeWidth="3.500" />
        </g>
        <g data-k="run">
          <path d="M34 -30Q66 -48 78 -30" fill="none" strokeWidth="13" /><path d="M34 -30Q66 -48 78 -30" fill="none" stroke="#8792b8" strokeWidth="5" />
          <g data-k="paws"><path d="M-28 -16L-52 -4M-18 -14L-38 6M28 -14L50 2M20 -14L36 8" strokeWidth="13" /><path d="M-28 -16L-52 -4M-18 -14L-38 6M28 -14L50 2M20 -14L36 8" stroke="#8792b8" strokeWidth="5" /></g>
          <path d="M-36 -20Q-30 -42 0 -40Q36 -42 40 -22Q30 -8 0 -10Q-28 -6 -36 -20Z" fill="#8792b8" /><path d="M-6 -39L-3 -28M8 -40L10 -29M21 -38L22 -28" strokeWidth="3.500" />
        </g>
        <g data-k="catHead">
          <path d="M-22 -12L-20 -36L-6 -26H8L22 -36L23 -12Q22 12 0 13Q-22 12 -22 -12Z" fill="#8792b8" /><path d="M-3 -24V-15M5 -24V-17" strokeWidth="3.500" />
          <g data-k="catEyes" strokeWidth="3"><ellipse cx="-9" cy="-6" rx="7" ry="8" fill="#d8ff6a" /><ellipse cx="10" cy="-6" rx="7" ry="8" fill="#d8ff6a" /><ellipse cx="-8" cy="-6" rx="2" ry="5" fill={INK} stroke="none" /><ellipse cx="11" cy="-6" rx="2" ry="5" fill={INK} stroke="none" /></g>
          <path d="M-3 4H4L0 8Z" fill={PINK} strokeWidth="2.500" /><path d="M-18 4L-30 2M-18 8L-28 11M19 4L31 2M19 8L29 11" strokeWidth="2.500" />
        </g>
        <g data-k="gasp"><path d="M-5 -34L5 -34L3 -8H-3Z" fill={SUN} strokeWidth="4" /><circle cy="4" r="5" fill={SUN} strokeWidth="4" /></g>
      </g>
      {/* Light left hanging in the air by the first pass */}
      {[CYAN, VIOLET, PINK].map((c, i) => <g key={c}><path data-k={'neon' + i} fill="none" stroke={c} strokeLinecap="round" opacity=".5" /><path data-k={'core' + i} fill="none" stroke="#fff" strokeLinecap="round" /></g>)}
      {Array.from({ length: DUST }, (_, i) => <g key={i} data-k={'dust' + i}><Smoke tone={i} /></g>)}
    </Layer>
  )
})

/** Painted on the wall of the night behind the rider: wings, fire and lightning. */
export const Glory = memo(function Glory() {
  return (
    <Layer>
      <g data-k="halo" fill={PINK}>{Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 0L-30 -560H30Z" transform={`rotate(${i * 22.5})`} opacity=".3" />)}</g>
      {Array.from({ length: FLAMES }, (_, i) => <g key={i} data-k={'flame' + i}><Flame /></g>)}
      {[-1, 1].map((s) => (
        <g key={s} data-k={'wing' + s} stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
          {/* Three rows of feathers; each opens after the one under it */}
          <g data-k={'plumeC' + s}>{[0, 1, 2, 3, 4].map((i) => <path key={i} d="M0 -9Q70 -34 148 -22Q160 -6 142 4Q70 14 0 9Z" transform={`rotate(${-46 + i * 19}) scale(${1.06 - i * 0.09} 1)`} fill={i % 2 ? '#8ef0ff' : '#dffbff'} />)}</g>
          <g data-k={'plumeB' + s}>{[0, 1, 2, 3].map((i) => <path key={i} d="M0 -9Q52 -26 104 -16Q114 -2 98 6Q50 13 0 9Z" transform={`rotate(${-42 + i * 20}) scale(${1.04 - i * 0.08} 1)`} fill={i % 2 ? '#fff' : '#c4b0ff'} />)}</g>
          <g data-k={'plumeA' + s}><path d="M-6 -16Q38 -62 74 -50Q82 -32 64 -22Q80 -16 68 -4Q74 8 56 12Q26 30 -4 20Z" fill="#fff" /><path d="M14 -20Q36 -40 60 -38M16 -4Q38 -14 56 -10" fill="none" stroke="#9fb4e8" strokeWidth="4" /></g>
        </g>
      ))}
      {Array.from({ length: BOLTS }, (_, i) => <g key={i} data-k={'bolt' + i}><path d={BOLT} fill={i % 2 ? CYAN : SUN} stroke={INK} strokeWidth="6" strokeLinejoin="round" /><path d="M2 -20L-9 -1H1" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></g>)}
    </Layer>
  )
})

const Part = ({ children }: { children: ReactNode }) => <svg className="bike-part" viewBox="0 0 390 844" width="390" height="844">{children}</svg>
export const Side = memo(function Side() { return <Part><SideBike glow="bk-glow" /></Part> })
export const FrontUnder = memo(function FrontUnder() { return <Part><FrontBikeBack /><g data-k="seat"><Rider /></g></Part> })
export const FrontOver = memo(function FrontOver() { return <Part><FrontBike /></Part> })

export const Weather = memo(function Weather() {
  return (
    <Layer>
      {Array.from({ length: SMOKE }, (_, i) => <g key={i} data-k={'smoke' + i}><Smoke tone={i} /></g>)}
      {Array.from({ length: PUFFS * 2 }, (_, i) => <g key={i} data-k={'puff' + i}><Smoke tone={i} /></g>)}
      {Array.from({ length: SPARKS }, (_, i) => <path key={i} data-k={'spark' + i} d="M0 -3.500L-30 0L0 3.500Q6 0 0 -3.500Z" fill={i % 2 ? SUN : FIRE} />)}
      <g data-k="slam">
        <path d="M0 -58L15 -30L50 -44L36 -12L74 0L38 14L52 46L16 32L0 60L-15 32L-52 46L-38 14L-76 0L-36 -12L-50 -44L-14 -30Z" fill={SUN} stroke={INK} strokeWidth="7" strokeLinejoin="round" />
        <path d="M0 -38L10 -20L34 -29L25 -8L50 0L26 10L34 30L11 21L0 40L-10 21L-34 30L-26 10L-50 0L-25 -8L-34 -29L-9 -20Z" fill="#fff" /><text y="13" textAnchor="middle" className="bike-slam">طاخ!</text>
      </g>
      {Array.from({ length: PAPERS }, (_, i) => (
        <g key={i} data-k={'paper' + i} stroke={INK} strokeWidth="4" strokeLinejoin="round">
          <path d="M-20 -26L14 -28L22 -18L20 26L-22 28Z" fill={i % 3 === 1 ? '#ffe9a8' : '#fff'} /><path d="M14 -28L12 -17L22 -18" fill="#cfdcf7" strokeWidth="3" />
          {i % 3 === 0 ? <path d="M-12 -12H6M-12 -2H12M-12 8H12M-12 18H2" stroke="#7d92cc" strokeWidth="3.500" /> : i % 3 === 1 ? <path d="M-12 -14H4M-14 14L-4 -2L4 8L12 -4" stroke={RED} strokeWidth="4" fill="none" /> : <><circle cy="-4" r="8" fill={PINK} strokeWidth="3" /><path d="M-12 14H12" stroke="#7d92cc" strokeWidth="4" /></>}
        </g>
      ))}
    </Layer>
  )
})

/** Over the lobby itself: rubber on the page, and the last of the smoke. */
export const Leaving = memo(function Leaving() {
  return (
    <Layer>
      <path data-k="trail" fill="none" stroke="#151b3f" strokeLinecap="butt" /><path data-k="trail2" fill="none" stroke="#5a66ad" strokeDasharray="6 9" />
      {Array.from({ length: 8 }, (_, i) => <g key={i} data-k={'end' + i}><Smoke tone={i} /></g>)}
      <circle data-k="ring" fill="none" stroke={CYAN} strokeWidth="7" />
    </Layer>
  )
})
