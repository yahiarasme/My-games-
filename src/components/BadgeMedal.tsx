import { Flame, Gamepad2, Lock, Medal, Trophy, Users, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { TrackId } from '@/lib/profileStats'

const ICONS: Record<TrackId, LucideIcon> = { matches: Gamepad2, wins: Trophy, podiums: Medal, streak: Flame, crowd: Users }
const RIBBON: Record<TrackId, string> = { matches: '#74c9ff', wins: '#ff512d', podiums: '#7a5cf5', streak: '#e8364f', crowd: '#2fb36d' }
// [light, dark, inner] per tier; index 0 is locked.
const METAL = [
  ['#eef1f6', '#c9d0dc', '#aab3c3'],
  ['#f6bd8b', '#b8632b', '#8f4a1d'],
  ['#f4f6fa', '#9aa7b8', '#6e7b8f'],
  ['#fff27a', '#f5b800', '#c98a00'],
  ['#dff6ff', '#4fc3ff', '#1d7fc4'],
] as const

function star(points: number, outer: number, inner: number, cx = 50, cy = 50) {
  return Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer
    const a = (Math.PI / points) * i - Math.PI / 2
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`
  }).join(' ')
}
const HEX = Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 3) * i - Math.PI / 2
  return `${(50 + 42 * Math.cos(a)).toFixed(1)},${(50 + 42 * Math.sin(a)).toFixed(1)}`
}).join(' ')

/** A medal whose shape grows with the tier: circle → hexagon → scalloped → crowned star. Decorative. */
export function BadgeMedal({ track, tier, size = 72, className }: { track: TrackId; tier: number; size?: number; className?: string }) {
  const [light, dark, inner] = METAL[tier]
  const Icon = tier === 0 ? Lock : ICONS[track]
  const ribbon = tier === 0 ? '#c3cad8' : RIBBON[track]
  const id = `m-${track}-${tier}`
  const body = { fill: `url(#${id})`, stroke: 'var(--navy)', strokeWidth: 3, strokeLinejoin: 'round' as const }
  return <span aria-hidden className={cn('relative inline-block shrink-0', tier === 0 && 'opacity-80', className)} style={{ width: size, height: size * 1.2 }}>
    <svg viewBox="0 0 100 120" className="absolute inset-0 size-full overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={light} /><stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <path d="M30 70 L22 116 L36 106 L44 117 L50 76 Z" fill={ribbon} stroke="var(--navy)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M70 70 L78 116 L64 106 L56 117 L50 76 Z" fill={ribbon} stroke="var(--navy)" strokeWidth="3" strokeLinejoin="round" />
      {tier <= 1 && <circle cx="50" cy="50" r="38" {...body} />}
      {tier === 2 && <polygon points={HEX} {...body} />}
      {tier === 3 && <polygon points={star(12, 45, 39)} {...body} />}
      {tier === 4 && <>
        <polygon points={star(8, 47, 38)} {...body} />
        <path d="M34 12 L40 -2 L50 8 L60 -2 L66 12 Z" fill="#f9e900" stroke="var(--navy)" strokeWidth="3" strokeLinejoin="round" />
      </>}
      <circle cx="50" cy="50" r="25" fill={inner} stroke="var(--navy)" strokeWidth="2.5" />
      <ellipse cx="38" cy="30" rx="10" ry="5" fill="white" opacity=".45" transform="rotate(-28 38 30)" />
    </svg>
    <Icon className="absolute text-white" strokeWidth={2.5}
      style={{ width: size * 0.3, height: size * 0.3, left: size * 0.35, top: size * 0.35 }} />
  </span>
}
