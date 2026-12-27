import { memo, type ReactNode } from 'react'
import { STAR } from '../shapes'
import { CREAM, GOLD, Hand, INK, Mizmar, RED, SUN, Tabla, TablaHead, TablaSkin, TEAL } from './props'

export const BULBS = 12
export const CONFETTI = 96
export const isStar = (i: number) => i % 7 === 0
export const SCALLOPS = 18
const COLORS = [RED, SUN, TEAL, '#ff6fae', GOLD]

function Layer({ children }: { children: ReactNode }) {
  return <svg className="zaffa-layer" viewBox="0 0 390 844" width="390" height="844">{children}</svg>
}

/** A comic burst instead of a circle: the street breaks through the lobby. */
const BURST = Array.from({ length: 40 }, (_, i) => {
  const r = i % 2 ? 100 : 84 + (i % 3) * 3
  const a = (i / 40) * Math.PI * 2
  return `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`
}).join('') + 'Z'

function House({ x, w, top, fill, side, children }: { x: number; w: number; top: number; fill: string; side: string; children?: ReactNode }) {
  return (
    <g transform={`translate(${x} ${top})`} stroke={INK} strokeWidth="5" strokeLinejoin="round">
      <rect width={w} height={900 - top} fill={fill} />
      <rect x={w - 14} width="14" height={900 - top} fill={side} stroke="none" />
      <rect x="-7" y="-12" width={w + 14} height="16" rx="3" fill={side} />
      {children}
    </g>
  )
}

function Shutters({ x, y, lit = true }: { x: number; y: number; lit?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} strokeWidth="4">
      <path d="M0 0Q17 -13 34 0V44H0Z" fill={lit ? '#ffd35c' : '#3a1c62'} />
      <path d="M-13 2L0 0V44L-13 48ZM47 2L34 0V44L47 48Z" fill="#0e7f86" />
      <path d="M-11 13L-2 11M-11 23L-2 22M-11 33L-2 32M45 13L36 11M45 23L36 22M45 33L36 32" strokeWidth="2.5" />
    </g>
  )
}

function Balcony({ y, w, color }: { y: number; w: number; color: string }) {
  return (
    <g transform={`translate(0 ${y})`} strokeWidth="4">
      <path d={`M-8 0H${w + 8}V8H-8Z`} fill={CREAM} />
      <path d={`M-4 8H${w + 4}V40Q${w / 2} 47 -4 40Z`} fill={color} />
      <path d={Array.from({ length: Math.floor(w / 15) }, (_, i) => `M${i * 15 + 6} 9q7 14 0 31`).join('')} fill="none" stroke={SUN} strokeWidth="3" />
    </g>
  )
}

/** The neighbour who starts the zaghrouta before anyone else. */
function Auntie() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-31 52Q-34 14 0 10Q34 14 31 52Z" fill="#7b2fb4" />
      <path d="M-22 6Q-28 -38 0 -40Q28 -38 22 6Q12 24 0 25Q-12 24 -22 6Z" fill={RED} />
      <path d="M-14 -8Q-15 -28 0 -28Q15 -28 14 -8Q12 11 0 11Q-12 11 -14 -8Z" fill="#dc9a62" />
      <path d="M-10 -13q4 -5 8 0M3 -13q4 -5 8 0" fill="none" strokeWidth="3" />
      <ellipse cy="1" rx="6" ry="6.5" fill="#6d1124" strokeWidth="3" />
      <path data-k="tongue" d="M-3 3Q0 0 3 3Q3 8 0 8Q-3 8 -3 3Z" fill="#ff7d88" stroke="none" />
      <path d="M-18 -18Q0 -30 18 -18" fill="none" stroke={SUN} strokeWidth="3" />
      <g data-k="palm"><path d="M33 34Q38 14 20 4" fill="none" stroke={INK} strokeWidth="17" /><path d="M33 34Q38 14 20 4" fill="none" stroke="#7b2fb4" strokeWidth="9" /><path d="M8 -5Q17 -14 26 -4Q28 6 19 9Q10 7 8 -5Z" fill="#dc9a62" strokeWidth="3.5" /></g>
      <g data-k="trill" fill="none" stroke={SUN} strokeWidth="4"><path d="M-24 -4q-8 -5 -14 0M-25 6q-9 1 -12 8M-22 -16q-5 -9 -13 -9" /></g>
    </g>
  )
}
function Uncle() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-28 54Q-30 16 0 12Q30 16 28 54Z" fill="#fff" />
      <path d="M-10 14Q0 32 10 14" fill="#c98650" />
      <path d="M-17 -8Q-18 -30 0 -31Q18 -30 17 -8Q15 14 0 14Q-15 14 -17 -8Z" fill="#c98650" />
      <path d="M-17 -14Q-20 -33 -5 -34Q0 -39 6 -34Q20 -32 17 -14Q8 -24 -17 -14Z" fill={INK} />
      <path d="M-9 -7v2M8 -7v2" strokeWidth="5" />
      <path d="M-13 2Q-6 -4 0 1Q6 -4 13 2Q6 7 0 4Q-6 7 -13 2Z" fill={INK} strokeWidth="2" />
      <g data-k="clapA"><path d="M-27 34Q-34 10 -8 -44" fill="none" strokeWidth="17" /><path d="M-27 34Q-34 10 -8 -44" fill="none" stroke="#c98650" strokeWidth="9" /></g>
      <g data-k="clapB"><path d="M27 34Q34 10 8 -44" fill="none" strokeWidth="17" /><path d="M27 34Q34 10 8 -44" fill="none" stroke="#c98650" strokeWidth="9" /></g>
    </g>
  )
}

const LIMB = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const
function Limb({ d, w, fill, rim }: { d: string; w: number; fill: string; rim: string }) {
  return <><path d={d} {...LIMB} stroke={rim} strokeWidth={w + 5} /><path d={d} {...LIMB} stroke={fill} strokeWidth={w} /></>
}

/** Dancers are shadow puppets with a neon rim. Feet on the origin; arms turn at the shoulder. */
function StickDancer({ k, rim }: { k: string; rim: string }) {
  const f = '#2b1055'
  return (
    <g data-k={k}>
      <g data-k={k + 'A'}>
        <Limb d="M0 0Q20 -14 12 -44" w={13} fill={f} rim={rim} />
        <g transform="translate(12 -46)"><g data-k={k + 'S'}><path d="M-52 0Q0 -7 52 0" {...LIMB} stroke={INK} strokeWidth="11" /><path d="M-52 0Q0 -7 52 0" {...LIMB} stroke={SUN} strokeWidth="5" /></g><circle r="8.5" fill={f} stroke={rim} strokeWidth="2.5" /></g>
      </g>
      <Limb d="M-14 -3L-20 2M14 -3L20 2" w={10} fill={f} rim={rim} />
      <path d="M-19 -92Q0 -102 19 -92L23 -56L37 -7Q0 8 -37 -7L-23 -56Z" fill={f} stroke={rim} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M0 -97V-62M-12 -7L-7 -52M12 -7L7 -52" stroke={rim} strokeWidth="2.5" strokeLinecap="round" opacity=".7" />
      <path d="M-24 -58Q0 -50 24 -58L25 -49Q0 -41 -25 -49Z" fill={rim} />
      <Limb d="M-17 -84Q-42 -74 -36 -60Q-30 -52 -20 -54" w={12} fill={f} rim={rim} />
      <g data-k={k + 'H'}>
        <circle r="15" cy="-11" fill={f} stroke={rim} strokeWidth="2.5" />
        <path d="M-17 -16Q-14 -32 2 -31Q18 -30 17 -15Q0 -23 -17 -16Z" fill={CREAM} stroke={rim} strokeWidth="2.5" />
        <path d="M-8 -5Q0 -11 8 -5" stroke={rim} strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
    </g>
  )
}
function ClapDancer({ k, rim }: { k: string; rim: string }) {
  const f = '#3d0f55'
  return (
    <g data-k={k}>
      <path data-k={k + 'V'} d="M-10 -104Q-36 -92 -34 -52Q-20 -60 -8 -88Z" fill={rim} opacity=".85" />
      <path d="M-16 -91Q0 -99 16 -91L12 -62Q34 -30 40 -5Q20 6 0 1Q-20 6 -40 -5Q-34 -30 -12 -62Z" fill={f} stroke={rim} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-13 -62Q0 -56 13 -62M-24 -30Q0 -20 24 -30M-32 -16Q0 -5 32 -16" stroke={rim} strokeWidth="3" fill="none" strokeDasharray="1 6" strokeLinecap="round" />
      <g data-k={k + 'H'}>
        <path d="M-15 -4Q-18 -30 0 -31Q18 -30 15 -4Q8 7 0 7Q-8 7 -15 -4Z" fill={rim} />
        <path d="M-9 -8Q-10 -22 0 -22Q10 -22 9 -8Q7 1 0 1Q-7 1 -9 -8Z" fill={f} />
      </g>
      <g data-k={k + 'A'}><Limb d="M0 0Q-24 -16 -2 -52" w={11} fill={f} rim={rim} /></g>
      <g data-k={k + 'B'}><Limb d="M0 0Q24 -16 2 -52" w={11} fill={f} rim={rim} /></g>
    </g>
  )
}
function DaffPlayer({ k, rim }: { k: string; rim: string }) {
  const f = '#28105a'
  return (
    <g data-k={k}>
      <Limb d="M-9 -40L-12 -2H-19M9 -40L12 -2H19" w={14} fill={f} rim={rim} />
      <path d="M-20 -92Q0 -101 20 -92L18 -34Q0 -28 -18 -34Z" fill={f} stroke={rim} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-19 -92L-4 -34M19 -92L4 -34" stroke={rim} strokeWidth="3" />
      <g data-k={k + 'H'}><circle r="15" cy="-11" fill={f} stroke={rim} strokeWidth="2.5" /><path d="M-17 -10Q-15 -31 3 -29L25 -20Q14 -14 -17 -10Z" fill={rim} /></g>
      <g data-k={k + 'A'}>
        <Limb d="M-16 0Q-34 -20 -20 -42M16 0Q34 -20 20 -42" w={12} fill={f} rim={rim} />
        <g transform="translate(0 -58)"><g data-k={k + 'S'}>
          <circle r="24" fill="#ffe9bd" stroke={INK} strokeWidth="8" /><circle r="24" fill="none" stroke={rim} strokeWidth="3" />
          <g fill={SUN} stroke={INK} strokeWidth="2">{[0, 60, 120, 180, 240, 300].map((a) => <circle key={a} r="4" cx="24" transform={`rotate(${a})`} />)}</g>
          <path d="M-12 -8Q-4 -16 8 -13" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g></g>
      </g>
    </g>
  )
}

/** One panel of the ceremonial tent: Cairo appliqué, cut by hand and never quite even. */
function Scallop({ i }: { i: number }) {
  const cloth = [RED, '#172f7a', TEAL][i % 3]
  return (
    <g data-k={'v' + i}>
      <path d="M-30 -330H30V8Q30 44 0 48Q-30 44 -30 8Z" fill={cloth} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M-23 -10V7Q-23 36 0 40Q23 36 23 7V-10" fill="none" stroke={SUN} strokeWidth="3.5" />
      {[-262, -192, -122, -52].map((y) => (
        <g key={y} transform={`translate(0 ${y})`}>
          <path d="M0 -29Q9 -11 27 0Q9 11 0 29Q-9 11 -27 0Q-9 -11 0 -29Z" fill={CREAM} stroke={INK} strokeWidth="2.5" />
          <path d="M0 -17Q5 -6 16 0Q5 6 0 17Q-5 6 -16 0Q-5 -6 0 -17Z" fill={i % 3 ? RED : TEAL} /><circle r="4.5" fill={SUN} />
          <path d="M-30 -35Q0 -28 30 -35" fill="none" stroke={SUN} strokeWidth="4" />
        </g>
      ))}
      <path d="M0 0Q6 9 0 24Q-6 9 0 0ZM-15 8Q-3 11 -2 25Q-14 21 -15 8ZM15 8Q3 11 2 25Q14 21 15 8Z" fill={CREAM} />
      <g transform="translate(0 49)"><path d="M-3 0H3L6 22Q0 26 -6 22Z" fill={SUN} stroke={INK} strokeWidth="3" /><circle r="5" fill={GOLD} stroke={INK} strokeWidth="3" /></g>
    </g>
  )
}

export const Street = memo(function Street() {
  return (
    <Layer>
      <defs>
        <clipPath id="zf-iris"><path data-k="iris" d={BURST} /></clipPath>
        <linearGradient id="zf-sky" x2="0" y2="1">
          <stop stopColor="#1c1158" /><stop offset=".38" stopColor="#7c1d78" /><stop offset=".62" stopColor="#e2374f" /><stop offset=".85" stopColor="#ffa52e" />
        </linearGradient>
        <radialGradient id="zf-glow"><stop stopColor="#fff3a6" stopOpacity=".95" /><stop offset=".45" stopColor="#ffc53a" stopOpacity=".55" /><stop offset="1" stopColor="#ff8f2e" stopOpacity="0" /></radialGradient>
        <pattern id="zf-dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><circle r="1.7" cx="4.5" cy="4.5" fill="#3a0d56" opacity=".3" /></pattern>
      </defs>
      <path data-k="rim2" d={BURST} fill={INK} />
      <path data-k="rim" d={BURST} fill={SUN} />
      <g clipPath="url(#zf-iris)">
        <rect x="-700" y="-300" width="1800" height="1500" fill="url(#zf-sky)" />
        <g data-k="rays" fill="#ff4f86" opacity=".34">
          {Array.from({ length: 14 }, (_, i) => <path key={i} d="M0 0L-88 -900H88Z" transform={`rotate(${(i * 360) / 14})`} />)}
        </g>
        <rect x="-700" y="-300" width="1800" height="1500" fill="url(#zf-dots)" />
        <g data-k="far" fill="#55166f">
          {[[-300, 96, 360], [-200, 80, 300], [-122, 90, 390], [-34, 74, 330], [38, 62, 408], [98, 86, 372], [184, 60, 420], [242, 78, 352], [318, 70, 396], [386, 92, 318], [476, 84, 372], [558, 100, 330]].map(([x, w, y], i) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              <rect width={w} height="560" /><rect x="10" y="-16" width={w! * 0.4} height="18" />
              {i % 3 === 0 && <path d={`M${w! - 24} 0V-34M${w! - 34} -38Q${w! - 20} -22 ${w! - 12} -44`} stroke="#55166f" strokeWidth="5" fill="none" />}
              {i % 3 === 1 && <path d={`M${w! - 30} 0V-14Q${w! - 30} -34 ${w! - 18} -34Q${w! - 6} -34 ${w! - 6} -14V0Z`} />}
              <g fill="#ffb347">{[0, 1, 2, 3].map((n) => <rect key={n} x={12 + (n % 2) * 28} y={24 + n * 32} width="12" height="17" rx="2" opacity={(n + i) % 3 ? 0.85 : 0.2} />)}</g>
            </g>
          ))}
        </g>
        <circle data-k="halo" r="190" fill="url(#zf-glow)" />
        <g data-k="nearL">
          <House x={-190} w={150} top={250} fill="#1a9aa0" side="#0e6f7c"><Shutters x={52} y={60} /><Shutters x={52} y={190} lit={false} /></House>
          <House x={-52} w={128} top={310} fill="#f06a35" side="#b83b2c">
            <Shutters x={52} y={30} /><g transform="translate(72 116)"><g data-k="auntie"><Auntie /></g></g><g transform="translate(10 160)"><Balcony y={0} w={112} color="#0e7f86" /></g><Shutters x={52} y={250} />
          </House>
        </g>
        <g data-k="nearR">
          <House x={428} w={150} top={262} fill="#f3a52c" side="#c46d1c"><Shutters x={40} y={60} lit={false} /><Shutters x={40} y={180} /></House>
          <House x={312} w={128} top={296} fill="#c43a6e" side="#86245a">
            <Shutters x={26} y={34} lit={false} /><g transform="translate(47 128)"><g data-k="uncle"><Uncle /></g></g><g transform="translate(4 176)"><Balcony y={0} w={112} color={RED} /></g><Shutters x={36} y={262} />
          </House>
        </g>
        <g data-k="crowd" fill="#4b1266">
          {Array.from({ length: 21 }, (_, i) => (
            <g key={i} data-k={'h' + i}>
              <path d="M-24 90V24Q-22 4 0 4Q22 4 24 24V90Z" /><circle r="15" cy="-8" />
              <path d={i % 3 ? 'M-18 24Q-34 0 -24 -34' : 'M-18 24Q-34 0 -24 -34M18 24Q34 0 24 -34'} fill="none" stroke="#4b1266" strokeWidth="11" strokeLinecap="round" />
              <circle cx="-24" cy="-38" r="7.5" />{i % 3 === 0 && <circle cx="24" cy="-38" r="7.5" />}
            </g>
          ))}
        </g>
        <path d="M-700 640Q195 600 1100 640V1200H-700Z" fill="#c9562c" />
        <path d="M-700 640Q195 600 1100 640" fill="none" stroke={INK} strokeWidth="5" />
        <path data-k="ground" d="M-420 668H-330M-240 690H-120M-40 664H40M120 700H240M300 672H400M470 694H560" stroke="#ffb25e" strokeWidth="6" strokeLinecap="round" />
        <StickDancer k="m0" rim={TEAL} />
        <DaffPlayer k="m1" rim={SUN} />
        <ClapDancer k="m2" rim="#ff7fb5" />
        <StickDancer k="m3" rim={SUN} />
        <ClapDancer k="m4" rim={TEAL} />
        <DaffPlayer k="m5" rim="#ff7fb5" />
      </g>
      <g data-k="valance">{Array.from({ length: SCALLOPS }, (_, i) => <Scallop key={i} i={i} />)}</g>
      {[0, 1].map((s) => (
        <g key={s} data-k={'string' + s}>
          <path data-k={'wire' + s} fill="none" stroke={INK} strokeWidth="4.5" />
          {Array.from({ length: BULBS }, (_, i) => {
            const fill = COLORS[(i + s * 2) % COLORS.length]
            return (
              <g key={i} data-k={`l${s}-${i}`}>
                <g data-k={`g${s}-${i}`}><circle cy="16" r="27" fill={fill} opacity=".22" /><circle cy="16" r="18" fill={fill} opacity=".4" /></g>
                <path d="M-6 0H6V9H-6Z" fill="#3b4a78" stroke={INK} strokeWidth="3" />
                <path d="M-6 8H6Q14 15 11 24Q7 33 0 33Q-7 33 -11 24Q-14 15 -6 8Z" fill="#5d5f86" stroke={INK} strokeWidth="3.5" />
                <g data-k={`o${s}-${i}`}><path d="M-6 8H6Q14 15 11 24Q7 33 0 33Q-7 33 -11 24Q-14 15 -6 8Z" fill={fill} stroke={INK} strokeWidth="3.5" /><path d="M-5 14Q-7 19 -5 24" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" /></g>
              </g>
            )
          })}
        </g>
      ))}
    </Layer>
  )
})

const SLEEVES = ['#fff', TEAL, '#7b2fb4', RED, '#2f6fe0', SUN]
const SKINS = ['#dc9a62', '#a9683c', '#c98650', '#8a5230', '#dc9a62', '#c98650']

export const Front = memo(function Front() {
  return (
    <Layer>
      {/* The neighbourhood carries the player on a tray, the way it carries a groom. */}
      {SLEEVES.map((sleeve, i) => (
        <g key={i} data-k={'arm' + i} stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M-17 62L17 62L25 330H-25Z" fill={sleeve} />
          <path d="M-13 64V24H13V64Z" fill={SKINS[i]} />
          <path d="M-20 70L20 70" stroke={i % 2 ? SUN : INK} strokeWidth="8" />
          <path d="M-21 -2Q-24 24 -13 32H12Q25 26 22 4L20 -14Q15 -21 10 -14V-19Q5 -27 0 -19V-17Q-5 -26 -10 -16V-10Q-17 -16 -21 -2Z" fill={SKINS[i]} />
          <path d="M-9 -8V6M1 -10V6M11 -7V6" strokeWidth="3" fill="none" />
        </g>
      ))}
      {/* The front row, close enough to be only heads and shoulders. */}
      {Array.from({ length: 15 }, (_, i) => (
        <g key={i} data-k={'near' + i} fill={i % 2 ? '#2a0f55' : '#39126a'} stroke={INK} strokeWidth="5" strokeLinejoin="round">
          <path d="M-52 330V64Q-50 30 -16 26H16Q50 30 52 64V330Z" />
          <path d="M-24 4Q-26 -30 0 -31Q26 -30 24 4Q20 32 0 32Q-20 32 -24 4Z" />
          {i % 4 === 0 && <path d="M-25 -4Q-27 -34 0 -34Q27 -34 25 -4Q0 -14 -25 -4Z" fill={TEAL} />}
          {i % 4 === 1 && <path d="M-28 34Q-34 -38 0 -38Q34 -38 28 34Q0 46 -28 34Z" fill="#b3266e" />}
          {i % 4 === 3 && <path d="M-27 -2Q-34 -26 -14 -34Q4 -44 20 -32Q32 -20 27 -3Q10 -16 -27 -2Z" fill={CREAM} />}
          <path d="M-46 70Q-44 38 -18 34" fill="none" stroke={i % 2 ? '#ff7fb5' : SUN} strokeWidth="3.5" strokeLinecap="round" opacity=".8" />
        </g>
      ))}
      <g data-k="tray" strokeLinejoin="round" strokeLinecap="round">
        <path d="M-116 4Q0 36 116 4L108 40Q0 66 -108 40Z" fill={RED} stroke={INK} strokeWidth="6" />
        <path d="M-108 40Q0 66 108 40" fill="none" stroke={SUN} strokeWidth="5" strokeDasharray="1 11" />
        <g data-k="fringe">
          {[-90, -60, -30, 0, 30, 60, 90].map((x) => (
            <path key={x} d={`M${x - 5} ${55 - x * x * 0.0016}h10l3 20q-8 6 -16 0Z`} fill={GOLD} stroke={INK} strokeWidth="4" />
          ))}
        </g>
        <ellipse rx="122" ry="21" fill={GOLD} stroke={INK} strokeWidth="6" />
        <ellipse cy="-3" rx="104" ry="14" fill="#fff0a4" /><ellipse cy="-1" rx="92" ry="10.5" fill="#ffd34a" />
        <path d="M-96 6Q-60 13 -30 14" stroke="#fff" strokeWidth="5" fill="none" opacity=".8" />
      </g>
      <g data-k="smack" fill="none" stroke={SUN} strokeWidth="9" strokeLinecap="round"><path d="M-128 -8L-168 -30M-134 12H-178M128 -8L168 -30M134 12H178M-112 -26L-138 -62M112 -26L138 -62" /></g>
      {[0, 1].map((s) => (
        <g key={s} data-k={'cannon' + s}>
          <g data-k={'barrel' + s} stroke={INK} strokeWidth="6" strokeLinejoin="round">
            <path d="M-20 30L-32 -62H32L20 30Q0 42 -20 30Z" fill={TEAL} />
            <path d="M-28 -32L31 -52V-34L-25 -12ZM-23 8L27 -10L24 10L-20 26Z" fill={SUN} stroke="none" />
            <path d="M-20 30L-32 -62H32L20 30Q0 42 -20 30Z" fill="none" />
            <ellipse cy="-62" rx="33" ry="11" fill="#5b1f22" />
          </g>
          <g data-k={'blast' + s}><path d="M0 -8L-14 -60L-30 -50L-28 -92L-8 -84L0 -122L12 -84L32 -94L28 -50L14 -58Z" fill={SUN} stroke={INK} strokeWidth="6" strokeLinejoin="round" /><path d="M0 -20L-8 -62L0 -86L9 -62Z" fill="#fff" /></g>
        </g>
      ))}
      <g data-k="mizmar">
        <g data-k="pipe"><Mizmar /></g>
        <g data-k="pompom" stroke={INK} strokeWidth="4" strokeLinejoin="round"><path d="M0 0Q6 14 0 26" fill="none" /><path d="M-9 26H9L13 54Q0 62 -13 54Z" fill={RED} /><path d="M-9 28H9" stroke={SUN} strokeWidth="6" /></g>
        <g data-k="blow" fill="none" stroke={SUN} strokeWidth="8" strokeLinecap="round"><path d="M138 -34Q152 0 138 34" /><path d="M158 -50Q180 0 158 50" /></g>
      </g>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} data-k={'note' + i} strokeLinejoin="round" stroke={INK} strokeWidth="5">
          {i % 2 ? <path d="M-4 12V-22L14 -14V-3L4 -8V14Q2 24 -8 23Q-17 20 -13 12Q-10 8 -4 12Z" fill={i % 4 === 1 ? TEAL : '#ff6fae'} />
            : <path d="M-14 12V-20L16 -26V8Q15 17 6 17Q-2 13 3 6Q6 4 9 5V-13L-7 -10V16Q-8 26 -17 25Q-25 21 -20 14Q-17 11 -14 12Z" fill={i % 4 ? CREAM : SUN} />}
        </g>
      ))}
      <g data-k="tabla">
        <g data-k="drum"><Tabla id="zf-tabla" /><TablaHead /><g data-k="skin"><TablaSkin /></g></g>
        <g data-k="rings" fill="none" strokeLinecap="round"><ellipse rx="70" ry="20" stroke={INK} strokeWidth="11" /><ellipse rx="70" ry="20" stroke={SUN} strokeWidth="6" /></g>
        <g data-k="handL"><g transform="translate(-34 -20)"><Hand sleeve={TEAL} /></g></g>
        <g data-k="handR"><g transform="translate(34 -20) scale(-1 1)"><Hand sleeve="#7b2fb4" /></g></g>
      </g>
    </Layer>
  )
})

export const Confetti = memo(function Confetti() {
  return (
    <Layer>
      {Array.from({ length: CONFETTI }, (_, i) => (
        <g key={i} data-k={'c' + i}>
          {isStar(i) ? <path d={STAR} fill={SUN} stroke={INK} strokeWidth="5" transform="scale(.8)" />
            : i % 6 === 3 ? <circle r="6.5" fill={COLORS[i % 5]} />
              : i % 6 === 5 ? <path d="M-9 -4Q-4 -12 0 -4T9 -4" fill="none" stroke={COLORS[i % 5]} strokeWidth="5" strokeLinecap="round" />
                : <rect x="-7" y="-4.5" width="14" height="9" rx="1.5" fill={i % 7 ? COLORS[i % 5] : '#fff'} />}
        </g>
      ))}
      {[0, 1, 2].map((i) => <circle key={i} data-k={'ring' + i} fill="none" stroke={[SUN, RED, TEAL][i]} strokeWidth="7" />)}
    </Layer>
  )
})
