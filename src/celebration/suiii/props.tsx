/* The stadium and its people, drawn once: the scene, the shop card and the thumbnail share these. */
import { rnd } from '@/entrance/motion'

export const INK = '#0b1422'
export const TEAL = '#0f9690'
export const TEAL_DARK = '#08635f'
export const GOLD = '#ffc928'
export const GOLD_DEEP = '#d28d0b'
export const SKIN = '#e8b27a'
export const GRASS_A = '#2f9e4f'
export const GRASS_B = '#278a43'
export const CROWD = ['#16264a', '#1d2f5c', '#13203f', '#24366b', '#101b36']
export const SCARF = ['#ffc928', '#18b7ae', '#ff5d8f', '#f2f6ff', '#ff8a3c']
export const FIREWORK_BURSTS = 4
export const SPARKS = 16
export const CONFETTI = 34
export const FIREWORK_TINTS = ['#ffd84a', '#5ff0e0', '#ff7aa8', '#fff2b8']

/** A football, front on. The origin is the middle. */
export function Ball({ r = 40 }: { r?: number }) {
  const k = r / 40
  return (
    <g stroke={INK} strokeWidth={4 * k} strokeLinejoin="round" strokeLinecap="round">
      <circle r={r} fill="#fbfcff" />
      <path d="M0 -14L13 -4L8 11H-8L-13 -4Z" fill="#162033" transform={`scale(${k})`} />
      <path d="M0 -14V-33M13 -4L31 -10M8 11L19 27M-8 11L-19 27M-13 -4L-31 -10" fill="none" transform={`scale(${k})`} strokeWidth="3" />
      <path d="M-31 -10L-37 6L-30 20M31 -10L37 6L30 20M-12 -34L0 -40L12 -34L0 -26Z" fill="#162033" transform={`scale(${k})`} strokeWidth="2.5" />
      <path d={`M${-r * 0.6} ${-r * 0.55}Q${-r * 0.2} ${-r * 0.9} ${r * 0.3} ${-r * 0.8}`} fill="none" stroke="#fff" strokeWidth={5 * k} opacity=".9" />
      <circle r={r} fill="none" stroke={INK} strokeWidth={4 * k} />
    </g>
  )
}

/** The night, the stands and the pitch. The pitch starts at y = 430. */
export function Arena() {
  return (
    <g>
      <rect x="-120" y="-120" width="630" height="560" fill="url(#su-sky)" />
      {Array.from({ length: 28 }, (_, i) => (
        <circle key={i} cx={-30 + rnd(i) * 450} cy={-20 + rnd(i + 70) * 150} r={0.8 + rnd(i + 3) * 1.4} fill="#fff" opacity={0.25 + rnd(i + 9) * 0.5} />
      ))}
      <path d="M-120 430L-120 205Q195 150 510 205V430Z" fill="#0a1328" />
      <path d="M-120 205Q195 150 510 205" fill="none" stroke="#2b3f78" strokeWidth="6" />
      <rect x="-120" y="430" width="630" height="520" fill={GRASS_B} />
      {Array.from({ length: 9 }, (_, i) => {
        const a = 430 + i * i * 7 + i * 9
        const b = 430 + (i + 1) * (i + 1) * 7 + (i + 1) * 9
        return i % 2 ? <rect key={i} x="-120" y={a} width="630" height={b - a} fill={GRASS_A} /> : null
      })}
      <path d="M-120 430H510" stroke="#d9f5de" strokeWidth="4" opacity=".7" />
      <ellipse cx="195" cy="740" rx="250" ry="62" fill="none" stroke="#d9f5de" strokeWidth="5" opacity=".6" />
      <path d="M-40 640L80 480H310L430 640" fill="none" stroke="#d9f5de" strokeWidth="5" opacity=".5" />
      <rect x="-120" y="430" width="630" height="520" fill="url(#su-vignette)" />
    </g>
  )
}

/** One row of the crowd: heads and shoulders, some in scarves, a few with arms up. */
export function CrowdRow({ row, count, size, y }: { row: number; count: number; size: number; y: number }) {
  return (
    <g data-k={'crowd' + row}>
      {Array.from({ length: count }, (_, i) => {
        const x = -40 + (i + 0.5 + (rnd(i + row * 9) - 0.5) * 0.5) * (470 / count)
        const h = y + (rnd(i + row * 31) - 0.5) * 8
        const tone = CROWD[Math.floor(rnd(i + row * 5) * CROWD.length)]
        const scarf = rnd(i * 3 + row) > 0.55 ? SCARF[Math.floor(rnd(i + row * 13) * SCARF.length)] : null
        return (
          <g key={i} transform={`translate(${x.toFixed(1)} ${h.toFixed(1)}) scale(${size})`}>
            <path d="M-17 40Q-17 14 0 14Q17 14 17 40Z" fill={tone} />
            {scarf && <path d="M-9 17Q0 24 9 17L8 26Q0 31 -8 26Z" fill={scarf} />}
            <circle cy="0" r="10.5" fill={tone} stroke="#2f4a92" strokeWidth="1.2" strokeOpacity=".55" />
            <g data-up="1" opacity="0">
              <path d="M-13 22L-22 -6M13 22L22 -6" stroke={tone} strokeWidth="6" strokeLinecap="round" />
              <circle cx="-22" cy="-8" r="4.5" fill={SKIN} opacity=".8" />
              <circle cx="22" cy="-8" r="4.5" fill={SKIN} opacity=".8" />
            </g>
          </g>
        )
      })}
    </g>
  )
}

/** A floodlight tower: a mast and a block of lamps. The origin is the foot of the mast. */
export function Tower({ k }: { k: number }) {
  return (
    <g>
      <path d="M-4 0V-170" stroke="#1a2547" strokeWidth="9" />
      <path d="M-4 0V-170" stroke="#3a4d86" strokeWidth="3" />
      <g data-k={'lamp' + k} transform="translate(-4 -182)">
        <rect x="-26" y="-18" width="52" height="34" rx="5" fill="#111b38" stroke="#4a5f9e" strokeWidth="3" />
        {Array.from({ length: 8 }, (_, i) => (
          <circle key={i} cx={-18 + (i % 4) * 12} cy={-9 + Math.floor(i / 4) * 17} r="4.6" fill="#fff9d6" data-k={`bulb${k}_${i}`} />
        ))}
      </g>
    </g>
  )
}

/** A figure in the colours of nobody: teal shirt, gold sash, white shorts. The origin is the hips. */
export function Footballer({ number }: { number: string }) {
  const stroke = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
  const leg = (side: 'L' | 'R', x: number) => (
    <g transform={`translate(${x} 0)`}>
      <g data-k={'thigh' + side} {...stroke}>
        <path d="M-12 -4H12L13 22H-13Z" fill="#fbfcff" />
        <path d="M-10 22H10L9 38H-9Z" fill={SKIN} />
        <g transform="translate(0 38)">
          <g data-k={'shin' + side}>
            <path d="M-10 -2H10L11 30H-11Z" fill={GOLD} />
            <path d="M-10 -2H10L10 6H-10Z" fill={TEAL} />
            <path d="M-12 28H12Q22 30 22 42Q22 48 14 48H-10Q-16 46 -14 36Z" fill="#ff7a2a" />
            <path d="M-12 40H20" stroke="#fff" strokeWidth="3" opacity=".8" />
          </g>
        </g>
      </g>
    </g>
  )
  const arm = (side: 'L' | 'R', x: number) => (
    <g transform={`translate(${x} -54)`}>
      <g data-k={'arm' + side} {...stroke}>
        <path d="M-9 -4H9L8 22H-8Z" fill={TEAL} />
        <path d="M-8 16H8" stroke={GOLD} strokeWidth="4" />
        <path d="M-6 22H6L5 34H-5Z" fill={SKIN} />
        <g transform="translate(0 33)">
          <g data-k={'fore' + side}>
            <path d="M-6 -2H6L5 26H-5Z" fill={SKIN} />
            <path d="M-6 20H6" stroke="#fbfcff" strokeWidth="4" />
            <circle cy="30" r="7.5" fill={SKIN} />
          </g>
        </g>
      </g>
    </g>
  )
  return (
    <svg viewBox="-90 -130 180 260" className="su-body">
      {leg('L', -13)}
      {leg('R', 13)}
      <g data-k="torso" {...stroke}>
        <path d="M-31 -60Q0 -74 31 -60L26 -2H-26Z" fill={TEAL} />
        <path d="M-31 -60L-8 -62L26 -2H2Z" fill={GOLD} opacity=".95" stroke="none" />
        <path d="M-31 -60Q0 -74 31 -60" fill="none" />
        <path d="M-12 -64Q0 -52 12 -64" fill="#fbfcff" strokeWidth="3.5" />
        <path d="M-27 -2H27L30 20H-30Z" fill="#fbfcff" />
        <path d="M-29 8H29" stroke={GOLD} strokeWidth="5" />
        <text x="0" y="-22" textAnchor="middle" className="su-number">{number}</text>
        <path d="M-21 -44L-18 -38L-12 -38L-17 -34L-15 -28L-21 -32L-27 -28L-25 -34L-30 -38L-24 -38Z" fill="#fbfcff" strokeWidth="2" />
      </g>
      {arm('L', -33)}
      {arm('R', 33)}
    </svg>
  )
}
